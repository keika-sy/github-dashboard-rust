use std::time::{SystemTime, UNIX_EPOCH};

use axum::{
    extract::{Query, State},
    http::header,
    response::IntoResponse,
    routing::get,
    Json, Router,
};
use serde::Deserialize;
use tower_http::{cors::CorsLayer, trace::TraceLayer};

use crate::{
    error::AppError,
    github::validate_username,
    models::{Activity, Dashboard, Health, Profile, Repo},
    state::AppState,
    stats::compute_stats,
};

#[derive(Debug, Deserialize)]
struct UserQuery {
    user: Option<String>,
}

pub fn build_app(state: AppState) -> Router {
    Router::new()
        .route("/", get(index))
        .route("/style.css", get(style_css))
        .route("/app.js", get(app_js))
        .route("/api/health", get(health))
        .route("/api/dashboard", get(dashboard))
        .route("/api/profile", get(profile))
        .route("/api/repos", get(repos))
        .route("/api/activity", get(activity))
        .merge(crate::routes_extra::extra_routes())
        .fallback(not_found)
        .layer(CorsLayer::permissive())
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}

async fn index() -> impl IntoResponse {
    (
        [(header::CONTENT_TYPE, "text/html; charset=utf-8")],
        include_str!("../static/index.html"),
    )
}

async fn style_css() -> impl IntoResponse {
    (
        [(header::CONTENT_TYPE, "text/css; charset=utf-8")],
        include_str!("../static/style.css"),
    )
}

async fn app_js() -> impl IntoResponse {
    (
        [(header::CONTENT_TYPE, "text/javascript; charset=utf-8")],
        include_str!("../static/app.js"),
    )
}

async fn health() -> Json<Health> {
    Json(Health {
        status: "ok".to_string(),
        service: "github-dashboard-rust".to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
    })
}

async fn dashboard(
    State(state): State<AppState>,
    Query(query): Query<UserQuery>,
) -> Result<Json<Dashboard>, AppError> {
    let user = resolve_user(&state, query)?;

    if let Some(cached) = state.cache.get(&user).await {
        return Ok(Json(cached));
    }

    let (profile, repos, activity) = tokio::try_join!(
        state.github.profile(&user),
        state.github.repos(&user),
        state.github.activity(&user),
    )?;

    let dashboard = Dashboard {
        profile,
        stats: compute_stats(&repos),
        repos,
        activity,
        generated_at: unix_seconds_now(),
    };

    state.cache.put(user, dashboard.clone()).await;
    Ok(Json(dashboard))
}

async fn profile(
    State(state): State<AppState>,
    Query(query): Query<UserQuery>,
) -> Result<Json<Profile>, AppError> {
    let user = resolve_user(&state, query)?;
    Ok(Json(state.github.profile(&user).await?))
}

async fn repos(
    State(state): State<AppState>,
    Query(query): Query<UserQuery>,
) -> Result<Json<Vec<Repo>>, AppError> {
    let user = resolve_user(&state, query)?;
    Ok(Json(state.github.repos(&user).await?))
}

async fn activity(
    State(state): State<AppState>,
    Query(query): Query<UserQuery>,
) -> Result<Json<Vec<Activity>>, AppError> {
    let user = resolve_user(&state, query)?;
    Ok(Json(state.github.activity(&user).await?))
}

async fn not_found() -> AppError {
    AppError::NotFound("Rute tidak ditemukan".to_string())
}

/// Resolve the `?user=` query parameter, falling back to the configured
/// default user when it is missing or blank, then validate it.
fn resolve_user(state: &AppState, query: UserQuery) -> Result<String, AppError> {
    let user = query
        .user
        .map(|user| user.trim().to_string())
        .filter(|user| !user.is_empty())
        .unwrap_or_else(|| state.config.default_user.clone());
    validate_username(&user)?;
    Ok(user)
}

fn unix_seconds_now() -> String {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs().to_string())
        .unwrap_or_else(|_| "0".to_string())
}
