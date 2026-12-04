package feature_test

import (
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"sync"
	"testing"

	"go.laravel.com/model"
	"go.laravel.com/webtest"

	"app/filestore"
	"app/models"
	"app/tests"
)

func TestNormalizeS3AcrossCloudflareR2AliyunTencentAndMinIO(t *testing.T) {
	// 1. Cloudflare R2 URL with "/wxwork" bucket appended in endpoint path
	r2Norm, err := filestore.NormalizeS3(filestore.RawS3Input{
		Endpoint:  "https://7e91733f4314c8b6de32fbe842030997.r2.cloudflarestorage.com/wxwork",
		PublicURL: "https://pub-402e3c1344b74ce595bc7ccd38dc1a1e.r2.dev/",
		PathStyle: "auto",
	})
	if err != nil {
		t.Fatalf("unexpected error normalizing R2 config: %v", err)
	}
	if r2Norm.S3Disk.Endpoint != "https://7e91733f4314c8b6de32fbe842030997.r2.cloudflarestorage.com" {
		t.Fatalf("expected stripped R2 endpoint, got %q", r2Norm.S3Disk.Endpoint)
	}
	if r2Norm.S3Disk.Bucket != "wxwork" {
		t.Fatalf("expected extracted bucket 'wxwork', got %q", r2Norm.S3Disk.Bucket)
	}
	if r2Norm.S3Disk.Region != "auto" || !r2Norm.S3Disk.PathStyle {
		t.Fatalf("expected R2 region='auto' & PathStyle=true, got region=%q pathStyle=%v", r2Norm.S3Disk.Region, r2Norm.S3Disk.PathStyle)
	}
	if r2Norm.PublicURL != "https://pub-402e3c1344b74ce595bc7ccd38dc1a1e.r2.dev" {
		t.Fatalf("expected trimmed public URL, got %q", r2Norm.PublicURL)
	}

	// 2. Aliyun OSS with accidental "<bucket>." prefix in Endpoint host
	aliNorm, err := filestore.NormalizeS3(filestore.RawS3Input{
		Endpoint:  "https://acme-assets.oss-cn-hangzhou.aliyuncs.com",
		Bucket:    "acme-assets",
		PathStyle: "auto",
	})
	if err != nil {
		t.Fatalf("unexpected error normalizing Aliyun OSS config: %v", err)
	}
	if aliNorm.S3Disk.Endpoint != "https://oss-cn-hangzhou.aliyuncs.com" {
		t.Fatalf("expected deduplicated Aliyun endpoint, got %q", aliNorm.S3Disk.Endpoint)
	}
	if aliNorm.S3Disk.Region != "oss-cn-hangzhou" || aliNorm.S3Disk.PathStyle {
		t.Fatalf("expected Aliyun region='oss-cn-hangzhou' & PathStyle=false, got region=%q pathStyle=%v", aliNorm.S3Disk.Region, aliNorm.S3Disk.PathStyle)
	}

	// 3. Tencent COS region extraction & Virtual-Hosted default
	cosNorm, err := filestore.NormalizeS3(filestore.RawS3Input{
		Endpoint:  "https://cos.ap-shanghai.myqcloud.com",
		Bucket:    "corp-1250000000",
		PathStyle: "auto",
	})
	if err != nil {
		t.Fatalf("unexpected error normalizing Tencent COS: %v", err)
	}
	if cosNorm.S3Disk.Region != "ap-shanghai" || cosNorm.S3Disk.PathStyle {
		t.Fatalf("expected COS region='ap-shanghai' & PathStyle=false, got region=%q pathStyle=%v", cosNorm.S3Disk.Region, cosNorm.S3Disk.PathStyle)
	}
}

func TestAllUploadEndpointsRouteToS3OSSOnceConfigured(t *testing.T) {
	var mu sync.Mutex
	objects := make(map[string][]byte)
	var signedHeaders []string

	// Spin up an in-process S3-compatible server
	mockS3 := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()

		signedHeaders = append(signedHeaders, r.Header.Get("Authorization"))
		key := strings.TrimPrefix(r.URL.Path, "/")

		switch r.Method {
		case http.MethodPut:
			body, _ := io.ReadAll(r.Body)
			objects[key] = body
			w.Header().Set("ETag", `"mock-etag-123"`)
			w.WriteHeader(http.StatusOK)
		case http.MethodDelete:
			delete(objects, key)
			w.WriteHeader(http.StatusNoContent)
		case http.MethodHead:
			if b, ok := objects[key]; ok {
				w.Header().Set("Content-Length", fmt.Sprintf("%d", len(b)))
				w.WriteHeader(http.StatusOK)
				return
			}
			w.WriteHeader(http.StatusNotFound)
		default:
			w.WriteHeader(http.StatusOK)
		}
	}))
	defer mockS3.Close()

	client := tests.New(t)
	client.Seed("admin")

	client.Post("/admin/login", url.Values{
		"username": {"admin"},
		"password": {"password"},
	}).AssertRedirect("/admin")

	// 1. Live S3 connectivity probe endpoint works with R2-style "/wxwork" URL
	probeRes := client.PostJSON("/admin/settings/test-s3", map[string]any{
		"endpoint":   mockS3.URL + "/wxwork",
		"bucket":     "",
		"region":     "auto",
		"access_key": "R2_TEST_AK_123",
		"secret_key": "R2_TEST_SK_SECRET_456",
		"public_url": "https://pub-402e3c1344b74ce595bc7ccd38dc1a1e.r2.dev",
		"path_style": "auto",
	}).AssertOK()
	probeRes.AssertJSONPath("ok", true).AssertJSONPath("result.bucket", "wxwork")

	// 2. Save S3 OSS configuration globally via /admin/settings
	client.From("/admin/settings").PutJSON("/admin/settings", map[string]any{
		"values": map[string]string{
			"upload.driver":        "s3",
			"upload.s3_endpoint":   mockS3.URL + "/wxwork",
			"upload.s3_bucket":     "",
			"upload.s3_region":     "auto",
			"upload.s3_access_key": "R2_TEST_AK_123",
			"upload.s3_secret_key": "R2_TEST_SK_SECRET_456",
			"upload.s3_public_url": "https://pub-402e3c1344b74ce595bc7ccd38dc1a1e.r2.dev/",
			"upload.s3_path_style": "auto",
		},
	}).AssertRedirect("/admin/settings")

	// 3. Upload media attachment -> must go to S3 OSS and return r2.dev public URL
	mediaUpload := client.Upload(
		"/admin/media?picker=1",
		url.Values{"category": {"banner"}},
		webtest.FakeImage("file", "cloud-banner.png", 200, 100),
	).AssertOK()

	mediaUpload.AssertJSONPath("disk", "s3")

	att, err := model.Query[models.AdminAttachment]().WhereEq("original_name", "cloud-banner.png").First(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if att.Disk != "s3" {
		t.Fatalf("expected attachment disk='s3', got %q", att.Disk)
	}

	resolvedMediaURL := filestore.ResolveURL(client.Context(), att.Disk, att.Path)
	if !strings.HasPrefix(resolvedMediaURL, "https://pub-402e3c1344b74ce595bc7ccd38dc1a1e.r2.dev/uploads/banner/") {
		t.Fatalf("expected r2.dev public URL for media upload, got %q", resolvedMediaURL)
	}

	// 4. Upload admin profile avatar -> must ALSO go to S3 OSS and resolve to r2.dev public URL
	client.From("/admin/profile").
		Upload("/admin/profile/avatar", nil, webtest.FakeImage("avatar", "oss-avatar.png", 96, 96)).
		AssertRedirect("/admin/profile")

	adminRow, err := model.Query[models.AdminUser]().WhereEq("username", "admin").First(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if adminRow.Avatar == nil || !strings.HasPrefix(*adminRow.Avatar, "s3:admin-avatars/") {
		t.Fatalf("expected admin avatar to be stored on s3, got %v", adminRow.Avatar)
	}

	// Verify S3v4 Authorization signature & stored objects inside mock S3 bucket
	mu.Lock()
	objectCount := len(objects)
	firstAuth := ""
	if len(signedHeaders) > 0 {
		firstAuth = signedHeaders[0]
	}
	mu.Unlock()

	if objectCount != 2 {
		t.Fatalf("expected 2 stored S3 objects (1 media + 1 avatar), got %d", objectCount)
	}
	if !strings.HasPrefix(firstAuth, "AWS4-HMAC-SHA256") {
		t.Fatalf("expected AWS4-HMAC-SHA256 signature header, got %q", firstAuth)
	}

	// 5. Deleting the media attachment deletes the object from S3 OSS as well
	client.From("/admin/media").Delete(fmt.Sprintf("/admin/media/%d", att.ID)).AssertRedirect("/admin/media")

	mu.Lock()
	remainingAfterDelete := len(objects)
	mu.Unlock()
	if remainingAfterDelete != 1 {
		t.Fatalf("expected media object to be deleted from S3 bucket, remaining=%d", remainingAfterDelete)
	}
}
