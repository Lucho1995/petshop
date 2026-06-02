def test_list_products(client):
    resp = client.get("/api/v1/products/")
    assert resp.status_code == 200
    data = resp.get_json()
    assert "items" in data
    assert "pagination" in data


def test_list_categories(client):
    resp = client.get("/api/v1/products/categories")
    assert resp.status_code == 200


def test_get_product_not_found(client):
    resp = client.get("/api/v1/products/nonexistent-id")
    assert resp.status_code == 404
