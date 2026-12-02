"""Tests for multi-language code samples and algorithm runtime benchmark endpoint."""
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import select

from database import SessionLocal
from main import app
from Models.Algorithms import Algorithm, Category
from Models.Users import User
from Services.CodeSamplesCatalog import CODE_SAMPLES_BY_SLUG, SUPPORTED_LANGUAGES


def _user_with_role(client, role='USER'):
    username = f'bench{uuid4().hex[:10]}'
    email = f'{username}@example.com'
    reg = client.post('/auth/register', json={
        'username': username, 'email': email, 'password': 'Test@2026',
    })
    assert reg.status_code == 201, reg.text
    if role != 'USER':
        with SessionLocal() as db:
            db.get(User, reg.json()['id']).role = role
            db.commit()
    login = client.post('/auth/login', json={'login': username, 'password': 'Test@2026'})
    assert login.status_code == 200, login.text
    return {'Authorization': f"Bearer {login.json()['access_token']}"}


def _ensure_category(client, admin_headers, slug='sorting'):
    existing = client.get('/categories', headers=admin_headers).json()
    for item in existing:
        if item['slug'] == slug:
            return item['id']
    created = client.post('/categories', headers=admin_headers, json={
        'name': 'Sắp xếp', 'slug': slug, 'description': 'Kiểm thử benchmark',
    })
    assert created.status_code == 201, created.text
    return created.json()['id']


def _ensure_algorithm(client, admin_headers, category_id, slug, has_simulation=True):
    with SessionLocal() as db:
        row = db.scalar(select(Algorithm).where(Algorithm.slug == slug))
        if row is not None and row.is_deleted:
            row.is_deleted = False
            db.commit()
    existing = client.get(f'/algorithms/{slug}', headers=admin_headers)
    samples = [
        {'language': lang, 'code': code}
        for lang, code in CODE_SAMPLES_BY_SLUG.get(slug, {'python': 'pass'}).items()
    ]
    if existing.status_code == 200:
        data = existing.json()
        if {s['language'] for s in data['code_samples']} != {s['language'] for s in samples}:
            updated = client.put(f"/algorithms/{data['id']}", headers=admin_headers, json={
                'slug': data['slug'],
                'category_id': data['category_id'],
                'difficulty': data['difficulty'],
                'name': data['name'],
                'summary': data['summary'],
                'theory': data['theory'],
                'pseudocode': data['pseudocode'],
                'complexity': data['complexity'],
                'code_samples': samples,
                'has_simulation': has_simulation,
            })
            assert updated.status_code == 200, updated.text
            return updated.json()
        return data
    created = client.post('/algorithms', headers=admin_headers, json={
        'slug': slug,
        'category_id': category_id,
        'difficulty': 'EASY',
        'name': f'Thuật toán {slug}',
        'summary': 'Kiểm thử đo thời gian chạy',
        'theory': 'Lý thuyết kiểm thử',
        'pseudocode': 'return input',
        'complexity': {
            'time_best': 'O(n)', 'time_average': 'O(n log n)',
            'time_worst': 'O(n²)', 'space': 'O(1)',
        },
        'code_samples': samples,
        'has_simulation': has_simulation,
    })
    assert created.status_code == 201, created.text
    return created.json()


def test_benchmark_multi_language_sorting_search_and_graph():
    with TestClient(app) as client:
        admin = _user_with_role(client, 'ADMIN')
        learner = _user_with_role(client, 'USER')

        sorting_id = _ensure_category(client, admin, 'sorting-bench')
        bubble = _ensure_algorithm(client, admin, sorting_id, 'bubble-sort', has_simulation=True)
        assert {s['language'] for s in bubble['code_samples']} == {lang for lang, _ in SUPPORTED_LANGUAGES}

        # Unauthenticated rejected
        assert client.post('/algorithms/bubble-sort/benchmark', json={}).status_code == 401

        # Custom simulator input array
        res = client.post('/algorithms/bubble-sort/benchmark', headers=learner, json={
            'language': 'python',
            'compare_all': True,
            'values': [64, 34, 25, 78, 12, 92, 45, 56, 18, 83],
            'iterations': 30,
        })
        assert res.status_code == 200, res.text
        body = res.json()
        assert body['algorithm_slug'] == 'bubble-sort'
        assert body['input_size'] == 10
        assert body['iterations'] == 30
        assert body['selected_language'] == 'python'
        by_lang = {item['language']: item for item in body['results']}
        assert set(by_lang) == {'python', 'javascript', 'cpp', 'c'}
        assert by_lang['python']['available'] is True
        assert by_lang['python']['elapsed_ms'] > 0
        assert by_lang['python']['per_run_us'] > 0
        assert by_lang['python']['speedup_vs_selected'] == 1.0
        for row in body['results']:
            if row['available']:
                assert row['elapsed_ms'] > 0
                assert row['output_preview']

        # Binary search preset
        _ensure_algorithm(client, admin, sorting_id, 'binary-search', has_simulation=True)
        search_res = client.post('/algorithms/binary-search/benchmark', headers=learner, json={
            'language': 'cpp',
            'compare_all': True,
            'values': [5, 10, 15, 20, 25, 30],
            'target': 20,
            'iterations': 50,
        })
        assert search_res.status_code == 200, search_res.text
        search_py = next(r for r in search_res.json()['results'] if r['language'] == 'python')
        assert 'vị trí 3' in search_py['output_preview']

        # Graph Dijkstra
        _ensure_algorithm(client, admin, sorting_id, 'dijkstra', has_simulation=True)
        graph_res = client.post('/algorithms/dijkstra/benchmark', headers=learner, json={
            'language': 'python',
            'compare_all': True,
            'size': 6,
            'iterations': 20,
        })
        assert graph_res.status_code == 200, graph_res.text
        assert graph_res.json()['input_size'] == 6


def test_benchmark_validation_and_disabled_simulation():
    with TestClient(app) as client:
        admin = _user_with_role(client, 'ADMIN')
        cat_id = _ensure_category(client, admin, 'no-sim-bench')
        _ensure_algorithm(client, admin, cat_id, 'no-sim-algo', has_simulation=False)

        disabled = client.post('/algorithms/no-sim-algo/benchmark', headers=admin, json={
            'language': 'python',
        })
        assert disabled.status_code == 400

        bad_lang = client.post('/algorithms/bubble-sort/benchmark', headers=admin, json={
            'language': 'ruby',
        })
        assert bad_lang.status_code in (400, 404)

        extra_field = client.post('/algorithms/bubble-sort/benchmark', headers=admin, json={
            'language': 'python', 'unknown_key': 1,
        })
        assert extra_field.status_code == 400
