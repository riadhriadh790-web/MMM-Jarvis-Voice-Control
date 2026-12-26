/* Harnais d'aperçu : reproduit le contrat minimal de MagicMirror
 * (Module.register, Log, sendSocketNotification, sendNotification) pour exécuter
 * le vrai fichier MMM-Jarvis-Voice-Control.js hors de MagicMirror. */
(function () {
  const registered = { name: null, definition: null };
  let instance = null;

  window.Log = {
    info: function () {
      console.info.apply(console, ['[MMM-Jarvis-Voice-Control]'].concat(Array.from(arguments)));
    },
  };

  window.Module = {
    register: function (name, definition) {
      registered.name = name;
      registered.definition = definition;
    },
  };

  const kindLabels = { in: 'reçu', out: 'émis', info: 'info' };

  function formatTime(date) {
    return date.toTimeString().slice(0, 8);
  }

  function escapeHtml(value) {
    const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(value).replace(/[&<>"']/g, function (character) {
      return entities[character];
    });
  }

  function appendLog(kind, text) {
    const list = document.getElementById('eventLog');
    if (!list) return;

    const item = document.createElement('li');
    item.className = 'log__item';

    const time = document.createElement('span');
    time.className = 'log__time';
    time.textContent = formatTime(new Date());

    const tag = document.createElement('span');
    tag.className = 'log__tag log__tag--' + kind;
    tag.textContent = kindLabels[kind] || kind;

    const body = document.createElement('span');
    body.className = 'log__text';
    body.textContent = text;

    item.append(time, tag, body);
    list.appendChild(item);

    while (list.children.length > 50) {
      list.removeChild(list.firstChild);
    }
    list.scrollTop = list.scrollHeight;
  }

  function receive(notification, payload, logPayload) {
    appendLog('in', notification + (logPayload === undefined ? '' : ' : ' + logPayload));
    if (instance) {
      instance.socketNotificationReceived(notification, payload);
    }
  }

  function createInstance() {
    const moduleInstance = Object.create(registered.definition);
    moduleInstance.name = registered.name;

    moduleInstance.sendSocketNotification = function (notification, payload) {
      appendLog(
        'out',
        'socketNotification → ' + notification + (payload === undefined ? '' : ' : ' + payload)
      );
    };

    moduleInstance.sendNotification = function (notification, payload) {
      appendLog('out', notification + (payload === undefined ? '' : ' : ' + payload));
    };

    return moduleInstance;
  }

  function dispatch(action) {
    const responseInput = document.getElementById('responseText');
    const commandInput = document.getElementById('commandText');

    switch (action) {
      case 'conversation-started':
        receive('JARVIS_CONVERSATION_STARTED');
        break;
      case 'conversation-ended':
        receive('JARVIS_CONVERSATION_ENDED');
        break;
      case 'response-started': {
        const text = responseInput.value.trim();
        if (!text) {
          responseInput.focus();
          return;
        }
        // Le module injecte la réponse via innerHTML, on échappe donc le texte saisi.
        receive('JARVIS_RESPONSE_STARTED', escapeHtml(text), text);
        break;
      }
      case 'response-ended':
        receive('JARVIS_RESPONSE_ENDED');
        break;
      case 'timeout':
        receive('JARVIS_LISTEN_TIMEOUT');
        break;
      case 'error':
        receive('JARVIS_LISTEN_ERROR');
        break;
      case 'command': {
        const command = commandInput.value.trim();
        if (!command) {
          commandInput.focus();
          return;
        }
        receive('JARVIS_COMMAND', command, command);
        break;
      }
    }
  }

  function startClock() {
    const timeFormatter = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
    const clock = document.getElementById('clock');
    const date = document.getElementById('date');

    function render() {
      const now = new Date();
      clock.textContent = timeFormatter.format(now);
      date.textContent = dateFormatter.format(now);
    }

    render();
    setInterval(render, 1000);
  }

  function start() {
    if (!registered.definition) {
      console.error("[v0] Le module MMM-Jarvis-Voice-Control ne s'est pas enregistré.");
      return;
    }

    startClock();
    instance = createInstance();
    document.getElementById('moduleRegion').appendChild(instance.getDom());

    document.querySelectorAll('[data-action]').forEach(function (button) {
      button.addEventListener('click', function () {
        dispatch(button.dataset.action);
      });
    });

    window.jarvisPreview = { instance: instance, dispatch: dispatch };

    // Séquence de démonstration au chargement pour montrer les états du widget.
    appendLog('info', 'Module monté — séquence de démonstration');
    setTimeout(function () {
      receive('JARVIS_CONVERSATION_STARTED');
    }, 500);
    setTimeout(function () {
      const welcome = 'Bonjour, je vous écoute.';
      receive('JARVIS_RESPONSE_STARTED', escapeHtml(welcome), welcome);
    }, 1500);
    setTimeout(function () {
      receive('JARVIS_RESPONSE_ENDED');
    }, 4000);
  }

  window.JarvisPreview = { start: start };
})();
