// C: 修改状态与删除任务（PRD.md / API.md）
(function () {
  'use strict';

  function setMessage(text) {
    var message = document.getElementById('message');
    if (message) {
      message.textContent = text;
    }
  }

  async function readError(response) {
    try {
      var data = await response.json();
      if (data && typeof data.error === 'string' && data.error) {
        return '：' + data.error;
      }
    } catch (ignored) {
      // 响应不是 JSON 时退回状态码提示。
    }
    return '（HTTP ' + response.status + '）';
  }

  async function refreshQuietly() {
    try {
      await window.refreshBoard();
    } catch (ignored) {
      // refreshBoard 已把加载失败写入 #message。
    }
  }

  async function changeStatus(select) {
    var id = select.dataset.id;
    var status = select.value;
    var response;
    select.disabled = true;
    try {
      response = await fetch('/api/tasks/' + encodeURIComponent(id), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({ status: status })
      });
      if (!response.ok) {
        setMessage('修改状态失败' + (await readError(response)));
      } else {
        setMessage('任务状态已更新');
      }
    } catch (error) {
      setMessage('修改状态失败：无法连接服务器');
    } finally {
      select.disabled = false;
      // 成功时同步看板；失败时刷新以还原选择框状态。
      await refreshQuietly();
    }
  }

  async function deleteTask(button) {
    var id = button.dataset.id;
    if (!window.confirm('确定要删除该任务吗？')) {
      return;
    }

    var response;
    button.disabled = true;
    try {
      response = await fetch('/api/tasks/' + encodeURIComponent(id), {
        method: 'DELETE',
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) {
        setMessage('删除任务失败' + (await readError(response)));
      } else {
        setMessage('任务已删除');
      }
    } catch (error) {
      setMessage('删除任务失败：无法连接服务器');
    } finally {
      button.disabled = false;
      await refreshQuietly();
    }
  }

  function init() {
    document.addEventListener('change', function (event) {
      var target = event.target;
      if (!target || !target.closest) {
        return;
      }
      var select = target.closest('select.task-status');
      if (!select || select.disabled) {
        return;
      }
      changeStatus(select);
    });

    document.addEventListener('click', function (event) {
      var target = event.target;
      if (!target || !target.closest) {
        return;
      }
      var button = target.closest('button.task-delete');
      if (!button || button.disabled) {
        return;
      }
      deleteTask(button);
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
