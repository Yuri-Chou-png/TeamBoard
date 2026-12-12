// A: 任务看板渲染（PRD.md / API.md）
(function () {
  'use strict';

  var STATUS_LABELS = { todo: '待处理', doing: '进行中', done: '已完成' };
  var STATUSES = ['todo', 'doing', 'done'];

  function setMessage(text) {
    var message = document.getElementById('message');
    if (message) {
      message.textContent = text;
    }
  }

  function createTaskCard(task) {
    var card = document.createElement('article');
    card.className = 'task-card';
    card.dataset.id = task.id;

    var title = document.createElement('h3');
    title.className = 'task-title';
    // 使用 textContent，标题中的 HTML 只作为普通文字显示。
    title.textContent = task.title;
    card.appendChild(title);

    var select = document.createElement('select');
    select.className = 'task-status';
    select.dataset.id = task.id;
    select.setAttribute('aria-label', '任务状态');
    STATUSES.forEach(function (status) {
      var option = document.createElement('option');
      option.value = status;
      option.textContent = STATUS_LABELS[status];
      if (status === task.status) {
        option.selected = true;
      }
      select.appendChild(option);
    });
    card.appendChild(select);

    var remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'task-delete';
    remove.dataset.id = task.id;
    remove.textContent = '删除';
    remove.setAttribute('aria-label', '删除任务：' + task.title);
    card.appendChild(remove);

    return card;
  }

  function renderColumn(status, tasks) {
    var container = document.getElementById(status);
    if (!container) {
      return;
    }
    container.textContent = '';

    var items = tasks.filter(function (task) {
      return task && task.status === status;
    });

    if (items.length === 0) {
      var empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = '暂无任务';
      container.appendChild(empty);
      return;
    }

    var fragment = document.createDocumentFragment();
    items.forEach(function (task) {
      fragment.appendChild(createTaskCard(task));
    });
    container.appendChild(fragment);
  }

  async function refreshBoard() {
    var response;
    try {
      response = await fetch('/api/tasks', {
        method: 'GET',
        headers: { Accept: 'application/json' }
      });
    } catch (error) {
      setMessage('加载任务失败：无法连接服务器');
      throw error;
    }

    if (!response.ok) {
      var detail = '';
      try {
        var errorBody = await response.json();
        if (errorBody && typeof errorBody.error === 'string') {
          detail = '：' + errorBody.error;
        }
      } catch (ignored) {
        // 响应不是 JSON 时使用通用提示。
      }
      setMessage('加载任务失败' + detail);
      throw new Error('加载任务失败');
    }

    var data;
    try {
      data = await response.json();
    } catch (error) {
      setMessage('加载任务失败：响应格式错误');
      throw error;
    }

    var tasks = data && Array.isArray(data.tasks) ? data.tasks : [];
    STATUSES.forEach(function (status) {
      renderColumn(status, tasks);
    });
    return tasks;
  }

  window.refreshBoard = refreshBoard;

  document.addEventListener('DOMContentLoaded', function () {
    refreshBoard().catch(function () {
      // 错误提示已由 refreshBoard 写入 #message。
    });
  });
})();
