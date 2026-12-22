//! Static contract tests.
//!
//! This crate is binary-only (no `lib.rs`), so integration tests cannot
//! import its modules. Instead, these tests pin the contracts the binary
//! depends on:
//!
//! 1. `static/index.html` exposes every element ID the CSS and JS agents
//!    rely on (v0.1 and v0.2), plus the expected sort/accent/activity-filter
//!    options, asset links, and PWA wiring (manifest, icon, script order).
//! 2. The PWA assets (`manifest.webmanifest`, `sw.js`, `icon.svg`) and the
//!    v0.2 scripts (`features.js`, `repo-detail.js`) exist and carry the
//!    fields/strings the service worker and install prompt depend on.
//! 3. Representative GitHub API JSON payloads parse with `serde_json` and
//!    carry every field the models in `src/models.rs` require, with the
//!    expected JSON types (including `null` for optional fields).
//!
//! No network access is needed to run these tests.

use serde_json::{json, Value};

const INDEX_HTML: &str = include_str!("../static/index.html");
const MANIFEST: &str = include_str!("../static/manifest.webmanifest");
const SERVICE_WORKER: &str = include_str!("../static/sw.js");
const ICON_SVG: &str = include_str!("../static/icon.svg");
const FEATURES_JS: &str = include_str!("../static/features.js");
const REPO_DETAIL_JS: &str = include_str!("../static/repo-detail.js");

/// Element IDs required by the swarm contract. `static/style.css` and
/// `static/app.js` address the page exclusively through these IDs, so a
/// rename here would silently break styling and rendering.
const REQUIRED_IDS: &[&str] = &[
    "username-form",
    "username-input",
    "refresh-btn",
    "status",
    "profile-card",
    "stats-grid",
    "language-list",
    "repo-search",
    "sort-select",
    "repo-list",
    "activity-list",
    "generated-at",
];

/// Element IDs added in v0.2 (10 features): accent picker, user search
/// suggestions, share/export toolbar, contribution heatmap, language donut,
/// activity filter/pattern, compare panel, pinned repos, and repo modal.
/// `static/features.js` and `static/repo-detail.js` address these exactly.
const REQUIRED_IDS_V2: &[&str] = &[
    "accent-select",
    "user-suggestions",
    "share-btn",
    "copy-summary-btn",
    "export-btn",
    "contrib-total",
    "contrib-grid",
    "contrib-legend",
    "language-donut",
    "donut-legend",
    "activity-filter",
    "activity-pattern",
    "compare-form",
    "compare-input",
    "compare-btn",
    "compare-result",
    "pinned-section",
    "pinned-list",
    "repo-modal",
    "repo-modal-close",
    "repo-modal-content",
];

fn assert_has_id(html: &str, id: &str) {
    let double_quoted = format!("id=\"{id}\"");
    let single_quoted = format!("id='{id}'");
    assert!(
        html.contains(&double_quoted) || html.contains(&single_quoted),
        "static/index.html is missing required element id: {id}"
    );
}

#[test]
fn index_html_has_all_required_ids() {
    for id in REQUIRED_IDS {
        assert_has_id(INDEX_HTML, id);
    }
}

#[test]
fn index_html_links_assets_and_declares_language() {
    assert!(
        INDEX_HTML.contains("/style.css"),
        "index.html must link /style.css"
    );
    assert!(
        INDEX_HTML.contains("/app.js"),
        "index.html must load /app.js"
    );
    assert!(
        INDEX_HTML.contains("font-awesome") && INDEX_HTML.contains("6.5.2"),
        "index.html must load Font Awesome 6.5.2 from cdnjs"
    );
    assert!(
        INDEX_HTML.contains("lang=\"id\""),
        "index.html must declare lang=\"id\""
    );
    assert!(
        INDEX_HTML.contains("<noscript"),
        "index.html must include a noscript message"
    );
}

#[test]
fn index_html_has_all_sort_options() {
    for value in ["updated", "stars", "forks", "name"] {
        let double_quoted = format!("value=\"{value}\"");
        let single_quoted = format!("value='{value}'");
        assert!(
            INDEX_HTML.contains(&double_quoted) || INDEX_HTML.contains(&single_quoted),
            "sort-select is missing option value: {value}"
        );
    }
}

#[test]
fn index_html_has_all_required_ids_v2() {
    for id in REQUIRED_IDS_V2 {
        assert_has_id(INDEX_HTML, id);
    }
}

fn assert_has_option_value(html: &str, value: &str, context: &str) {
    let double_quoted = format!("value=\"{value}\"");
    let single_quoted = format!("value='{value}'");
    assert!(
        html.contains(&double_quoted) || html.contains(&single_quoted),
        "{context} is missing option value: {value}"
    );
}

#[test]
fn index_html_has_accent_and_activity_filter_options() {
    for value in ["mint", "blue", "violet", "pink"] {
        assert_has_option_value(INDEX_HTML, value, "accent-select");
    }
    for value in ["all", "push", "pull", "issues", "star", "create", "release", "other"] {
        assert_has_option_value(INDEX_HTML, value, "activity-filter");
    }
}

#[test]
fn index_html_wires_pwa_and_v2_scripts_in_order() {
    assert!(
        INDEX_HTML.contains("/manifest.webmanifest"),
        "index.html must link the PWA manifest"
    );
    assert!(
        INDEX_HTML.contains("/icon.svg"),
        "index.html must link the PWA icon"
    );
    assert!(
        INDEX_HTML.contains("theme-color"),
        "index.html must declare a theme-color meta"
    );
    // Script order matters: app.js defines window.GHDash, the v0.2 scripts
    // consume it. All three are deferred, so document order is run order.
    let app = INDEX_HTML.find("/app.js").expect("index.html must load /app.js");
    let features = INDEX_HTML
        .find("/features.js")
        .expect("index.html must load /features.js");
    let repo_detail = INDEX_HTML
        .find("/repo-detail.js")
        .expect("index.html must load /repo-detail.js");
    assert!(
        app < features && features < repo_detail,
        "scripts must load in order: /app.js, /features.js, /repo-detail.js"
    );
}

#[test]
fn manifest_is_valid_installable_pwa() {
    let manifest: Value =
        serde_json::from_str(MANIFEST).expect("manifest.webmanifest must be valid JSON");
    assert_eq!(manifest["name"], json!("Dasbor GitHub"));
    assert_eq!(manifest["short_name"], json!("GitHub Dash"));
    assert_eq!(manifest["start_url"], json!("/"));
    assert_eq!(manifest["display"], json!("standalone"));
    assert_eq!(manifest["background_color"], json!("#000000"));
    assert_eq!(manifest["theme_color"], json!("#000000"));
    let icons = manifest["icons"]
        .as_array()
        .expect("manifest must declare an icons array");
    assert!(!icons.is_empty(), "manifest icons must not be empty");
    assert!(
        icons.iter().any(|icon| {
            icon.get("src").and_then(Value::as_str) == Some("/icon.svg")
                || icon.get("src").and_then(Value::as_str) == Some("icon.svg")
        }),
        "manifest icons must reference icon.svg"
    );
    for (src, sizes) in [("/icon-192.png", "192x192"), ("/icon-512.png", "512x512")] {
        assert!(
            icons.iter().any(|icon| {
                icon.get("src").and_then(Value::as_str) == Some(src)
                    && icon.get("sizes").and_then(Value::as_str) == Some(sizes)
                    && icon.get("type").and_then(Value::as_str) == Some("image/png")
            }),
            "manifest icons must include PNG {src} {sizes} for installability"
        );
    }
}

#[test]
fn service_worker_caches_shell_and_bypasses_api() {
    assert!(
        SERVICE_WORKER.contains("ghdash-v12"),
        "sw.js must use the ghdash-v12 cache version"
    );
    for asset in [
        "/style.css",
        "/app.js",
        "/features.js",
        "/repo-detail.js",
        "/dialog-toast.js",
        "/icon.svg",
        "/manifest.webmanifest",
    ] {
        assert!(
            SERVICE_WORKER.contains(asset),
            "sw.js shell cache is missing asset: {asset}"
        );
    }
    assert!(
        SERVICE_WORKER.contains("/api/"),
        "sw.js must special-case /api/ requests (network-first)"
    );
}

#[test]
fn v2_assets_exist_and_are_nonempty() {
    assert!(ICON_SVG.contains("<svg"), "icon.svg must be an SVG document");
    assert!(!FEATURES_JS.trim().is_empty(), "features.js must not be empty");
    assert!(
        !REPO_DETAIL_JS.trim().is_empty(),
        "repo-detail.js must not be empty"
    );
}

/// Assert that `value` is a JSON object containing `key` with a string value.
fn assert_string_field(value: &Value, key: &str) {
    assert!(
        value.get(key).is_some_and(Value::is_string),
        "field {key:?} must be present and a string, got: {:?}",
        value.get(key)
    );
}

/// Assert that `value` is a JSON object containing `key` with an unsigned
/// integer value (the models use `u64` for every count).
fn assert_u64_field(value: &Value, key: &str) {
    assert!(
        value.get(key).is_some_and(Value::is_u64),
        "field {key:?} must be present and an unsigned integer, got: {:?}",
        value.get(key)
    );
}

/// Assert that `key` exists and is either a string or `null`
/// (the models use `Option<String>` for these fields).
fn assert_optional_string_field(value: &Value, key: &str) {
    let field = value
        .get(key)
        .unwrap_or_else(|| panic!("field {key:?} must be present"));
    assert!(
        field.is_string() || field.is_null(),
        "field {key:?} must be a string or null, got: {field:?}"
    );
}

#[test]
fn github_profile_json_has_required_fields() {
    // Shape of GET https://api.github.com/users/{username}, trimmed to the
    // fields the Profile model consumes (extra fields are ignored by serde).
    let profile: Value = serde_json::from_str(
        r#"{
            "login": "octocat",
            "name": "The Octocat",
            "avatar_url": "https://avatars.githubusercontent.com/u/583231?v=4",
            "html_url": "https://github.com/octocat",
            "bio": "Example account",
            "company": null,
            "location": "San Francisco",
            "blog": "",
            "public_repos": 8,
            "public_gists": 8,
            "followers": 12000,
            "following": 9,
            "created_at": "2011-01-25T18:44:36Z"
        }"#,
    )
    .expect("example profile JSON must parse");

    for key in ["login", "avatar_url", "html_url", "created_at"] {
        assert_string_field(&profile, key);
    }
    for key in ["name", "bio", "company", "location", "blog"] {
        assert_optional_string_field(&profile, key);
    }
    for key in ["public_repos", "public_gists", "followers", "following"] {
        assert_u64_field(&profile, key);
    }
    assert_eq!(profile["login"], json!("octocat"));
}

#[test]
fn github_repo_json_has_required_fields() {
    // Shape of one item from GET https://api.github.com/users/{username}/repos.
    let repo: Value = serde_json::from_str(
        r#"{
            "id": 1296269,
            "name": "Hello-World",
            "full_name": "octocat/Hello-World",
            "html_url": "https://github.com/octocat/Hello-World",
            "description": "My first repository on GitHub!",
            "language": null,
            "stargazers_count": 2500,
            "forks_count": 1800,
            "open_issues_count": 120,
            "watchers_count": 2500,
            "size": 180,
            "private": false,
            "fork": false,
            "archived": false,
            "default_branch": "master",
            "created_at": "2011-01-26T19:01:12Z",
            "updated_at": "2024-01-01T00:00:00Z",
            "pushed_at": "2024-01-01T00:00:00Z",
            "topics": ["example", "demo"]
        }"#,
    )
    .expect("example repo JSON must parse");

    for key in [
        "name",
        "full_name",
        "html_url",
        "default_branch",
        "created_at",
        "updated_at",
    ] {
        assert_string_field(&repo, key);
    }
    for key in ["description", "language", "pushed_at"] {
        assert_optional_string_field(&repo, key);
    }
    for key in [
        "id",
        "stargazers_count",
        "forks_count",
        "open_issues_count",
        "watchers_count",
        "size",
    ] {
        assert_u64_field(&repo, key);
    }
    for key in ["private", "fork", "archived"] {
        assert!(
            repo.get(key).is_some_and(Value::is_boolean),
            "field {key:?} must be present and a boolean, got: {:?}",
            repo.get(key)
        );
    }
    let topics = repo["topics"]
        .as_array()
        .expect("topics must be an array when present");
    assert!(topics.iter().all(Value::is_string));
}

#[test]
fn github_activity_json_has_required_fields() {
    // Shape of one item from GET https://api.github.com/users/{username}/events/public.
    // Note the wire field is literally "type" (renamed to event_type in Rust).
    let activity: Value = serde_json::from_str(
        r#"{
            "id": "12345678901",
            "type": "PushEvent",
            "created_at": "2024-01-01T12:00:00Z",
            "repo": {
                "id": 1296269,
                "name": "octocat/Hello-World",
                "url": "https://api.github.com/repos/octocat/Hello-World"
            },
            "payload": { "size": 1 }
        }"#,
    )
    .expect("example activity JSON must parse");

    for key in ["id", "type", "created_at"] {
        assert_string_field(&activity, key);
    }
    let repo = activity
        .get("repo")
        .expect("activity must carry a repo object");
    assert_u64_field(repo, "id");
    assert_string_field(repo, "name");
    assert_string_field(repo, "url");
    assert!(
        activity.get("payload").is_some_and(Value::is_object),
        "payload must be present as an object when sent by GitHub"
    );
}

#[test]
fn dashboard_and_health_json_shapes() {
    // GET /api/health
    let health = json!({
        "status": "ok",
        "service": "github-dashboard-rust",
        "version": "0.2.0"
    });
    assert_eq!(health["status"], json!("ok"));
    assert_string_field(&health, "service");
    assert_string_field(&health, "version");

    // GET /api/dashboard aggregates profile + stats + repos + activity.
    let dashboard = json!({
        "profile": { "login": "octocat" },
        "stats": {
            "total_repos": 1,
            "total_stars": 2500,
            "total_forks": 1800,
            "total_open_issues": 120,
            "total_watchers": 2500,
            "original_repos": 1,
            "forked_repos": 0,
            "archived_repos": 0,
            "languages": [
                { "language": "Rust", "repos": 1, "stars": 2500 }
            ],
            "top_repos": []
        },
        "repos": [],
        "activity": [],
        "generated_at": "1704110400"
    });
    for key in ["profile", "stats", "repos", "activity", "generated_at"] {
        assert!(
            dashboard.get(key).is_some(),
            "dashboard payload is missing key: {key}"
        );
    }
    assert!(dashboard["repos"].is_array());
    assert!(dashboard["activity"].is_array());
    assert_string_field(&dashboard, "generated_at");

    let stats = &dashboard["stats"];
    for key in [
        "total_repos",
        "total_stars",
        "total_forks",
        "total_open_issues",
        "total_watchers",
        "original_repos",
        "forked_repos",
        "archived_repos",
    ] {
        assert_u64_field(stats, key);
    }
    let language = &stats["languages"][0];
    assert_string_field(language, "language");
    assert_u64_field(language, "repos");
    assert_u64_field(language, "stars");
}

#[test]
fn v2_endpoint_json_shapes() {
    // GET /api/contributions?user=<nama>
    let contributions = json!({
        "user": "octocat",
        "total": 3,
        "days": [
            { "date": "2026-01-01", "count": 0, "level": 0 },
            { "date": "2026-01-02", "count": 1, "level": 1 },
            { "date": "2026-01-03", "count": 2, "level": 2 }
        ]
    });
    assert_string_field(&contributions, "user");
    assert_u64_field(&contributions, "total");
    let day = &contributions["days"][0];
    assert_string_field(day, "date");
    assert_u64_field(day, "count");
    assert_u64_field(day, "level");

    // GET /api/search/users?q=<kata>
    let search = json!({
        "total_count": 1,
        "items": [{
            "login": "octocat",
            "avatar_url": "https://avatars.githubusercontent.com/u/583231?v=4",
            "html_url": "https://github.com/octocat",
            "score": 1.0
        }]
    });
    assert_u64_field(&search, "total_count");
    let item = &search["items"][0];
    for key in ["login", "avatar_url", "html_url"] {
        assert_string_field(item, key);
    }
    assert!(item["score"].is_number(), "score must be a number");

    // GET /api/repo?owner=<nama>&name=<repo>
    let detail = json!({
        "repo": { "name": "Hello-World", "full_name": "octocat/Hello-World" },
        "languages": [{ "language": "Rust", "bytes": 1024, "percent": 100.0 }],
        "contributors": [{
            "login": "octocat",
            "avatar_url": "https://avatars.githubusercontent.com/u/583231?v=4",
            "html_url": "https://github.com/octocat",
            "contributions": 42
        }],
        "latest_release": {
            "tag_name": "v1.0.0",
            "name": null,
            "html_url": "https://github.com/octocat/Hello-World/releases/tag/v1.0.0",
            "published_at": "2026-01-01T00:00:00Z"
        },
        "recent_commits": [{
            "sha": "abc1234",
            "message": "Initial commit",
            "html_url": "https://github.com/octocat/Hello-World/commit/abc1234",
            "author_name": "octocat",
            "date": "2026-01-01T00:00:00Z"
        }]
    });
    for key in ["repo", "languages", "contributors", "latest_release", "recent_commits"] {
        assert!(detail.get(key).is_some(), "repo detail is missing key: {key}");
    }
    let language = &detail["languages"][0];
    assert_string_field(language, "language");
    assert_u64_field(language, "bytes");
    assert!(language["percent"].is_number(), "percent must be a number");
    assert_u64_field(&detail["contributors"][0], "contributions");
    assert_string_field(&detail["latest_release"], "tag_name");
    assert_optional_string_field(&detail["latest_release"], "name");
    let commit = &detail["recent_commits"][0];
    for key in ["sha", "message", "html_url", "author_name", "date"] {
        assert_string_field(commit, key);
    }
}

#[test]
fn error_json_shape() {
    // Every API error is serialized as {"error": {"code": ..., "message": ...}}.
    let error = json!({
        "error": {
            "code": "not_found",
            "message": "route not found"
        }
    });
    let inner = error.get("error").expect("error payload must nest under \"error\"");
    assert_string_field(inner, "code");
    assert_string_field(inner, "message");
}
