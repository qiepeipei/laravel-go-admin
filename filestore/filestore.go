package filestore

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"net"
	"net/url"
	"strings"
	"time"

	"go.laravel.com/config"
	"go.laravel.com/storage"
	"go.laravel.com/web"

	"app/settings"
)

const (
	DriverLocal  = "local"
	DriverS3     = "s3"
	DiskPublic   = "public"
	DiskS3       = "s3"
	AvatarS3Pref = "s3:"
)

// RawS3Input represents raw S3/OSS settings before smart normalization.
type RawS3Input struct {
	Endpoint  string
	Bucket    string
	Region    string
	AccessKey string
	SecretKey string
	PublicURL string
	PathStyle string // "auto", "true", "false"
	Prefix    string
}

// NormalizedS3 describes the resolved S3Disk configuration after smart provider normalization.
type NormalizedS3 struct {
	S3Disk    config.S3Disk
	PublicURL string
	Prefix    string
}

// TestProbeResult reports the outcome of a live S3 write/URL/delete probe.
type TestProbeResult struct {
	Endpoint  string `json:"endpoint"`
	Bucket    string `json:"bucket"`
	Region    string `json:"region"`
	PathStyle bool   `json:"path_style"`
	SampleURL string `json:"sample_url"`
	LatencyMs int64  `json:"latency_ms"`
}

// ActiveDriver returns "s3" when upload.driver is set to "s3", or "local" otherwise.
func ActiveDriver(ctx context.Context) string {
	drv := strings.ToLower(strings.TrimSpace(settings.String(ctx, "upload.driver", DriverLocal)))
	if drv == DriverS3 {
		return DriverS3
	}
	return DriverLocal
}

// ReadS3Settings reads the current S3/OSS settings from the cached dynamic settings store.
func ReadS3Settings(ctx context.Context) RawS3Input {
	return RawS3Input{
		Endpoint:  settings.String(ctx, "upload.s3_endpoint", ""),
		Bucket:    settings.String(ctx, "upload.s3_bucket", ""),
		Region:    settings.String(ctx, "upload.s3_region", "auto"),
		AccessKey: settings.String(ctx, "upload.s3_access_key", ""),
		SecretKey: settings.String(ctx, "upload.s3_secret_key", ""),
		PublicURL: settings.String(ctx, "upload.s3_public_url", ""),
		PathStyle: settings.String(ctx, "upload.s3_path_style", "auto"),
		Prefix:    settings.String(ctx, "upload.s3_prefix", ""),
	}
}

// NormalizeS3 normalizes endpoints, bucket names, regions, and addressing styles across
// Cloudflare R2, AWS S3, Aliyun OSS, Tencent COS, Huawei OBS, Volcengine TOS, MinIO, and other S3 stores.
func NormalizeS3(in RawS3Input) (NormalizedS3, error) {
	endpoint := strings.TrimSpace(in.Endpoint)
	bucket := strings.TrimSpace(in.Bucket)
	region := strings.TrimSpace(in.Region)
	accessKey := strings.TrimSpace(in.AccessKey)
	secretKey := strings.TrimSpace(in.SecretKey)
	publicURL := strings.TrimRight(strings.TrimSpace(in.PublicURL), "/")
	pathStyleMode := strings.ToLower(strings.TrimSpace(in.PathStyle))
	prefix := strings.Trim(strings.TrimSpace(in.Prefix), "/")

	var parsedEndpoint *url.URL
	if endpoint != "" {
		if !strings.Contains(endpoint, "://") {
			if isLocalHost(endpoint) {
				endpoint = "http://" + endpoint
			} else {
				endpoint = "https://" + endpoint
			}
		}
		u, err := url.Parse(endpoint)
		if err != nil || u.Host == "" {
			return NormalizedS3{}, errors.New("S3 Endpoint 格式无效，请填写完整的 HTTP/HTTPS 地址。")
		}

		// Handle Cloudflare R2 / MinIO console URLs that include "/<bucket>" at the end of Endpoint,
		// e.g. https://<account>.r2.cloudflarestorage.com/wxwork
		cleanPath := strings.Trim(u.Path, "/")
		if cleanPath != "" && !strings.Contains(cleanPath, "/") {
			if bucket == "" {
				bucket = cleanPath
				u.Path = ""
			} else if strings.EqualFold(bucket, cleanPath) {
				u.Path = ""
			}
		} else {
			u.Path = strings.TrimRight(u.Path, "/")
		}
		u.RawQuery = ""
		u.Fragment = ""
		parsedEndpoint = u
	}

	if bucket == "" {
		return NormalizedS3{}, errors.New("请填写 S3 / OSS 存储桶名称 (Bucket)，或在 Endpoint 中包含桶路径。")
	}

	if publicURL != "" && !strings.Contains(publicURL, "://") {
		if isLocalHost(publicURL) {
			publicURL = "http://" + publicURL
		} else {
			publicURL = "https://" + publicURL
		}
	}

	hostLower := ""
	if parsedEndpoint != nil {
		hostLower = strings.ToLower(parsedEndpoint.Hostname())
	}

	// Resolve Path-Style vs Virtual-Hosted-Style addressing.
	var usePathStyle bool
	switch pathStyleMode {
	case "true", "1", "yes", "path":
		usePathStyle = true
	case "false", "0", "no", "virtual":
		usePathStyle = false
	default:
		usePathStyle = inferPathStyle(hostLower, parsedEndpoint, bucket)
	}

	// If Virtual-Hosted mode is active and user pasted "<bucket>.oss-cn-hangzhou.aliyuncs.com",
	// strip the leading "<bucket>." from Endpoint host so the S3 driver does not double it.
	if !usePathStyle && parsedEndpoint != nil && bucket != "" {
		bucketPrefix := strings.ToLower(bucket) + "."
		if strings.HasPrefix(strings.ToLower(parsedEndpoint.Host), bucketPrefix) {
			parsedEndpoint.Host = parsedEndpoint.Host[len(bucketPrefix):]
			hostLower = strings.ToLower(parsedEndpoint.Hostname())
		}
	}

	finalEndpoint := ""
	if parsedEndpoint != nil {
		finalEndpoint = strings.TrimRight(parsedEndpoint.String(), "/")
	}

	// Resolve Region across cloud providers so local ~/.aws profiles never pollute non-AWS endpoints.
	resolvedRegion := resolveRegion(region, hostLower)

	return NormalizedS3{
		S3Disk: config.S3Disk{
			Bucket:    bucket,
			Region:    resolvedRegion,
			Endpoint:  finalEndpoint,
			PathStyle: usePathStyle,
			URL:       publicURL,
			Credentials: config.AWSCredentials{
				AccessKeyID:     accessKey,
				SecretAccessKey: secretKey,
			},
		},
		PublicURL: publicURL,
		Prefix:    prefix,
	}, nil
}

func isLocalHost(raw string) bool {
	host := raw
	if idx := strings.IndexByte(host, '/'); idx >= 0 {
		host = host[:idx]
	}
	if h, _, err := net.SplitHostPort(host); err == nil {
		host = h
	}
	return host == "localhost" || host == "127.0.0.1" || host == "::1"
}

func inferPathStyle(hostLower string, u *url.URL, bucket string) bool {
	if strings.ContainsAny(bucket, "./_") {
		return true
	}
	if u == nil {
		return false
	}
	// Cloudflare R2's wildcard SSL covers *.r2.cloudflarestorage.com (1 subdomain level),
	// so Path-Style must be enabled on account endpoints.
	if strings.HasSuffix(hostLower, ".r2.cloudflarestorage.com") ||
		strings.HasSuffix(hostLower, ".backblazeb2.com") {
		return true
	}
	// Aliyun OSS, Tencent COS, Huawei OBS, Volcengine TOS, and DigitalOcean Spaces require Virtual-Hosted style.
	if strings.HasSuffix(hostLower, ".aliyuncs.com") ||
		strings.HasSuffix(hostLower, ".myqcloud.com") ||
		strings.HasSuffix(hostLower, ".myhuaweicloud.com") ||
		strings.HasSuffix(hostLower, ".volces.com") ||
		strings.HasSuffix(hostLower, ".digitaloceanspaces.com") ||
		strings.HasSuffix(hostLower, ".amazonaws.com") {
		return false
	}
	// IP literals, localhost, or custom non-standard ports (e.g. MinIO :9000) default to Path-Style.
	if net.ParseIP(hostLower) != nil || hostLower == "localhost" || u.Port() != "" {
		return true
	}
	return false
}

func resolveRegion(configured, hostLower string) string {
	if configured != "" && !strings.EqualFold(configured, "auto") {
		return configured
	}
	if strings.HasSuffix(hostLower, ".r2.cloudflarestorage.com") {
		return "auto"
	}
	// Aliyun OSS: oss-cn-hangzhou.aliyuncs.com -> oss-cn-hangzhou
	if strings.HasSuffix(hostLower, ".aliyuncs.com") {
		sub := strings.TrimSuffix(hostLower, ".aliyuncs.com")
		if idx := strings.LastIndexByte(sub, '.'); idx >= 0 {
			sub = sub[idx+1:]
		}
		if sub != "" {
			return sub
		}
	}
	// Tencent COS: cos.ap-shanghai.myqcloud.com -> ap-shanghai
	if strings.HasSuffix(hostLower, ".myqcloud.com") {
		parts := strings.Split(strings.TrimSuffix(hostLower, ".myqcloud.com"), ".")
		if len(parts) > 0 && parts[len(parts)-1] != "cos" && parts[len(parts)-1] != "" {
			return parts[len(parts)-1]
		}
	}
	// Huawei OBS: obs.cn-north-4.myhuaweicloud.com -> cn-north-4
	if strings.HasSuffix(hostLower, ".myhuaweicloud.com") {
		parts := strings.Split(strings.TrimSuffix(hostLower, ".myhuaweicloud.com"), ".")
		if len(parts) > 0 && parts[len(parts)-1] != "obs" && parts[len(parts)-1] != "" {
			return parts[len(parts)-1]
		}
	}
	// Volcengine TOS: tos-s3-cn-beijing.volces.com -> cn-beijing
	if strings.HasSuffix(hostLower, ".volces.com") {
		sub := strings.TrimSuffix(hostLower, ".volces.com")
		sub = strings.TrimPrefix(sub, "tos-s3-")
		sub = strings.TrimPrefix(sub, "tos-")
		if sub != "" {
			return sub
		}
	}
	if strings.EqualFold(configured, "auto") {
		return "auto"
	}
	return "us-east-1"
}

// BuildS3Disk builds an on-demand *storage.Disk from the given raw S3 input.
func BuildS3Disk(ctx context.Context, raw RawS3Input) (*storage.Disk, NormalizedS3, error) {
	norm, err := NormalizeS3(raw)
	if err != nil {
		return nil, NormalizedS3{}, err
	}
	disk, err := storage.From(ctx).Build(norm.S3Disk)
	if err != nil {
		return nil, NormalizedS3{}, err
	}
	return disk, norm, nil
}

// DiskFor returns the *storage.Disk matching a persisted disk identifier ("public", "local", or "s3").
func DiskFor(ctx context.Context, diskName string) (*storage.Disk, error) {
	if diskName == DiskS3 {
		disk, _, err := BuildS3Disk(ctx, ReadS3Settings(ctx))
		return disk, err
	}
	if diskName == "" {
		diskName = DiskPublic
	}
	return storage.Use(diskName), nil
}

// StoreUpload stores an uploaded file onto the currently active storage backend ("s3" when OSS is enabled,
// otherwise the local "public" disk) and returns the disk name, relative object key, and public URL.
func StoreUpload(ctx context.Context, upload *web.Upload, directory string) (diskName, storedPath, publicURL string, err error) {
	cleanDir := strings.Trim(directory, "/")
	if ActiveDriver(ctx) == DriverS3 {
		s3Disk, norm, err := BuildS3Disk(ctx, ReadS3Settings(ctx))
		if err != nil {
			return "", "", "", err
		}
		targetDir := cleanDir
		if norm.Prefix != "" {
			targetDir = norm.Prefix + "/" + cleanDir
		}
		storedPath, err = upload.Store(ctx, s3Disk, targetDir)
		if err != nil {
			return "", "", "", fmt.Errorf("OSS 上传失败: %w", err)
		}
		publicURL, _ = s3Disk.URL(ctx, storedPath)
		return DiskS3, storedPath, publicURL, nil
	}

	pubDisk := storage.Use(DiskPublic)
	storedPath, err = upload.Store(ctx, pubDisk, cleanDir)
	if err != nil {
		return "", "", "", err
	}
	publicURL, _ = pubDisk.URL(ctx, storedPath)
	return DiskPublic, storedPath, publicURL, nil
}

// ResolveURL resolves the public URL for a file stored on either local "public" or "s3" OSS.
func ResolveURL(ctx context.Context, diskName, storedPath string) string {
	if storedPath == "" {
		return ""
	}
	if strings.HasPrefix(storedPath, "http://") || strings.HasPrefix(storedPath, "https://") {
		return storedPath
	}
	if diskName == DiskS3 {
		raw := ReadS3Settings(ctx)
		if norm, err := NormalizeS3(raw); err == nil && norm.PublicURL != "" {
			return norm.PublicURL + "/" + strings.TrimLeft(storedPath, "/")
		}
		if s3Disk, _, err := BuildS3Disk(ctx, raw); err == nil {
			if u, uErr := s3Disk.URL(ctx, storedPath); uErr == nil {
				return u
			}
		}
		return ""
	}
	u, err := storage.Use(DiskPublic).URL(ctx, storedPath)
	if err != nil {
		return ""
	}
	return u
}

// Delete removes a stored object from either local "public" or "s3" OSS.
func Delete(ctx context.Context, diskName, storedPath string) error {
	if storedPath == "" {
		return nil
	}
	disk, err := DiskFor(ctx, diskName)
	if err != nil {
		return err
	}
	return disk.Delete(ctx, storedPath)
}

// EncodeAvatarRef encodes disk + path into admin_users.avatar string ("s3:..." for OSS, plain path for public).
func EncodeAvatarRef(diskName, storedPath string) string {
	if diskName == DiskS3 {
		return AvatarS3Pref + storedPath
	}
	return storedPath
}

// DecodeAvatarRef splits an avatar reference back into (diskName, storedPath).
func DecodeAvatarRef(avatarRef string) (diskName, storedPath string) {
	if strings.HasPrefix(avatarRef, AvatarS3Pref) {
		return DiskS3, strings.TrimPrefix(avatarRef, AvatarS3Pref)
	}
	return DiskPublic, avatarRef
}

// ProbeConnection verifies S3 credentials, bucket write access, URL generation, and delete capability.
func ProbeConnection(ctx context.Context, raw RawS3Input) (*TestProbeResult, error) {
	if strings.TrimSpace(raw.AccessKey) == "" || strings.TrimSpace(raw.SecretKey) == "" {
		return nil, errors.New("请完整填写 Access Key ID 与 Secret Access Key。")
	}

	s3Disk, norm, err := BuildS3Disk(ctx, raw)
	if err != nil {
		return nil, err
	}

	var randBuf [6]byte
	_, _ = rand.Read(randBuf[:])
	probeKey := "_healthcheck/oss-probe-" + hex.EncodeToString(randBuf[:]) + ".txt"
	if norm.Prefix != "" {
		probeKey = norm.Prefix + "/" + probeKey
	}

	start := time.Now()
	probeCtx, cancel := context.WithTimeout(ctx, 12*time.Second)
	defer cancel()

	if err := s3Disk.Put(probeCtx, probeKey, []byte("laravel-go-admin oss connectivity check")); err != nil {
		return nil, fmt.Errorf("连接或写入桶 [%s] 失败：%w", norm.S3Disk.Bucket, err)
	}
	sampleURL, _ := s3Disk.URL(probeCtx, probeKey)
	_ = s3Disk.Delete(probeCtx, probeKey)

	return &TestProbeResult{
		Endpoint:  norm.S3Disk.Endpoint,
		Bucket:    norm.S3Disk.Bucket,
		Region:    norm.S3Disk.Region,
		PathStyle: norm.S3Disk.PathStyle,
		SampleURL: sampleURL,
		LatencyMs: time.Since(start).Milliseconds(),
	}, nil
}
