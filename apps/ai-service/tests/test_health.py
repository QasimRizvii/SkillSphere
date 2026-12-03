from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_endpoint_returns_healthy_status() -> None:
    response = client.get("/health")
    assert response.status_code == 200

    body = response.json()
    assert body["service"] == "skillsphere-ai-service"
    assert body["status"] == "healthy"
    assert body["version"] == "0.1.0"
    assert body["ai_provider_configured"] is False
    assert "timestamp" in body

