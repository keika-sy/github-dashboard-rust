mod cache;
mod config;
mod error;
mod github;
mod github_extra;
mod models;
mod models_extra;
mod routes;
mod routes_extra;
mod state;
mod stats;

use config::Config;
use state::AppState;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "github_dashboard_rust=info,tower_http=info".into()),
        )
        .with(tracing_subscriber::fmt::layer())
        .init();

    let config = Config::from_env();
    let addr = config.addr();
    let state = AppState::new(config).map_err(|e| e.to_string())?;
    let app = routes::build_app(state);

    let listener = tokio::net::TcpListener::bind(&addr).await?;
    tracing::info!("github-dashboard-rust listening on http://{addr}");
    axum::serve(listener, app)
        .with_graceful_shutdown(async {
            let _ = tokio::signal::ctrl_c().await;
            tracing::info!("shutdown signal received");
        })
        .await?;
    Ok(())
}
