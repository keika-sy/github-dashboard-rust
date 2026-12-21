//! Static contract tests.
//!
//! This crate is binary-only (no `lib.rs`), so integration tests cannot
//! import its modules. Instead, these tests pin the contracts the binary
//! depends on:
//!
//! 1. `static/index.html` exposes every element ID the CSS and JS agents
//!    rely on, plus the expected sort options and asset links.
//! 2. Representative GitHub API JSON payloads parse with `serde_json` and
//!    carry every field the models in `src/models.rs` require, with the
//!    expected JSON types (including `null` for optional fields).
//!
//! No network access is needed to run these tests.

use serde_json::{json, Value};

const INDEX_HTML: &str = include_str!("../static/index.html");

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
        "version": "0.1.0"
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
