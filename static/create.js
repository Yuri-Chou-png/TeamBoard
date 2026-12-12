// B: 新建任务（PRD.md / API.md）
(function () {
  'use strict';

  var TITLE_MAX_LENGTH = 80;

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

  async function createTask(title) {
    var response;
    try {
      response = await fetch('/api/tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({ title: title })
      });
    } catch (error) {
      setMessage('创建任务失败：无法连接服务器');
      return;
    }

    if (!response.ok) {
      setMessage('创建任务失败' + (await readError(response)));
      return;
    }

    var input = document.getElementById('task-title');
    if (input) {
      input.value = '';
      input.focus();
    }
    setMessage('任务已创建');

    try {
      await window.refreshBoard();
    } catch (ignored) {
      // refreshBoard 已把加载失败写入 #message。
    }
  }

  function init() {
    var form = document.getElementById('task-form');
    var input = document.getElementById('task-title');
    if (!form || !input) {
      return;
    }

    var submitting = false;
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (submitting) {
        return;
      }

      var title = input.value.trim();
      if (!title) {
        setMessage('请输入任务标题');
        input.focus();
        return;
      }
      if (title.length > TITLE_MAX_LENGTH) {
        setMessage('标题长度需为 1–80 个字符');
        input.focus();
        return;
      }

      submitting = true;
      var button = form.querySelector('button[type="submit"]');
      if (button) {
        button.disabled = true;
      }
      createTask(title).finally(function () {
        submitting = false;
        if (button) {
          button.disabled = false;
        }
      });
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
