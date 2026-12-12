import json
import os
import tempfile
import threading
import uuid

from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, 'data')
DATA_FILE = os.path.join(DATA_DIR, 'tasks.json')

VALID_STATUSES = ('todo', 'doing', 'done')
TITLE_MAX_LENGTH = 80

# 单进程内保护读改写；练习不要求多进程安全。
_store_lock = threading.Lock()


class StoreError(Exception):
    """数据文件读写失败。"""


def _load_tasks():
    if not os.path.exists(DATA_FILE):
        return []
    try:
        with open(DATA_FILE, 'r', encoding='utf-8') as fh:
            tasks = json.load(fh)
    except (OSError, json.JSONDecodeError) as exc:
        raise StoreError('读取任务数据失败: %s' % exc) from exc
    if not isinstance(tasks, list):
        raise StoreError('任务数据格式错误')
    return tasks


def _save_tasks(tasks):
    """写入临时文件后原子替换，避免半截文件。"""
    os.makedirs(DATA_DIR, exist_ok=True)
    fd, tmp_path = tempfile.mkstemp(
        dir=DATA_DIR, prefix='.tasks-', suffix='.json.tmp'
    )
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as fh:
            json.dump(tasks, fh, ensure_ascii=False, indent=2)
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(tmp_path, DATA_FILE)
    except OSError as exc:
        try:
            os.unlink(tmp_path)
        except OSError:
            pass
        raise StoreError('写入任务数据失败: %s' % exc) from exc


def _error(message, status_code):
    return jsonify(error=message), status_code


def _json_object():
    """只接受 JSON 对象；非法 JSON 或非对象返回 None。"""
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return None
    return payload


def _clean_title(payload):
    """校验并返回去首尾空格后的标题；非法时抛 ValueError。"""
    title = payload.get('title')
    if not isinstance(title, str):
        raise ValueError('标题必须是字符串')
    title = title.strip()
    if not title:
        raise ValueError('标题不能为空')
    if len(title) > TITLE_MAX_LENGTH:
        raise ValueError('标题长度不能超过 %d 个字符' % TITLE_MAX_LENGTH)
    return title


@app.get('/')
def index():
    return render_template('index.html')


@app.get('/api/tasks')
def list_tasks():
    try:
        with _store_lock:
            tasks = _load_tasks()
    except StoreError as exc:
        return _error(str(exc), 500)
    return jsonify(tasks=tasks)


@app.post('/api/tasks')
def create_task():
    payload = _json_object()
    if payload is None:
        return _error('请求体必须是合法的 JSON 对象', 400)
    try:
        title = _clean_title(payload)
    except ValueError as exc:
        return _error(str(exc), 400)

    task = {'id': str(uuid.uuid4()), 'title': title, 'status': 'todo'}
    try:
        with _store_lock:
            tasks = _load_tasks()
            tasks.append(task)
            _save_tasks(tasks)
    except StoreError as exc:
        return _error(str(exc), 500)
    return jsonify(task=task), 201


@app.patch('/api/tasks/<task_id>')
def update_task(task_id):
    payload = _json_object()
    if payload is None:
        return _error('请求体必须是合法的 JSON 对象', 400)
    status = payload.get('status')
    if not isinstance(status, str) or status not in VALID_STATUSES:
        return _error('状态只允许 todo、doing、done', 400)

    try:
        with _store_lock:
            tasks = _load_tasks()
            target = next((t for t in tasks if t.get('id') == task_id), None)
            if target is None:
                return _error('任务不存在', 404)
            target['status'] = status
            _save_tasks(tasks)
    except StoreError as exc:
        return _error(str(exc), 500)
    return jsonify(task=target)


@app.delete('/api/tasks/<task_id>')
def delete_task(task_id):
    try:
        with _store_lock:
            tasks = _load_tasks()
            remaining = [t for t in tasks if t.get('id') != task_id]
            if len(remaining) == len(tasks):
                return _error('任务不存在', 404)
            _save_tasks(remaining)
    except StoreError as exc:
        return _error(str(exc), 500)
    return jsonify(success=True)


@app.errorhandler(404)
def handle_not_found(error):
    if request.path.startswith('/api/'):
        return _error('接口或资源不存在', 404)
    return error


@app.errorhandler(405)
def handle_method_not_allowed(error):
    if request.path.startswith('/api/'):
        return _error('请求方法不允许', 405)
    return error


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(host='127.0.0.1', port=port)
