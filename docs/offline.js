(function () {
  'use strict';

  var status = document.getElementById('offline-status');
  if (!('serviceWorker' in navigator)) {
    status.textContent = 'Offline launch is not supported in this browser.';
    return;
  }

  status.textContent = 'Preparing offline access…';
  navigator.serviceWorker.register('./service-worker.js').then(function (registration) {
    return new Promise(function (resolve, reject) {
      var worker;
      var timer = setTimeout(function () {
        finish(reject);
      }, 15000);

      function finish(callback) {
        clearTimeout(timer);
        registration.removeEventListener('updatefound', watchWorker);
        if (worker) worker.removeEventListener('statechange', checkWorker);
        callback();
      }

      function checkWorker() {
        if (worker && worker.state === 'redundant' && !registration.active) {
          if (registration.installing && registration.installing !== worker) {
            watchWorker();
          } else if (!registration.waiting) {
            finish(reject);
          }
        }
      }

      function watchWorker() {
        if (worker) worker.removeEventListener('statechange', checkWorker);
        worker = registration.installing;
        if (worker) {
          worker.addEventListener('statechange', checkWorker);
          checkWorker();
        }
      }

      registration.addEventListener('updatefound', watchWorker);
      watchWorker();
      if (!registration.active && !registration.waiting && !worker) {
        finish(reject);
      }
      navigator.serviceWorker.ready.then(function () {
        finish(resolve);
      }, function () {
        finish(reject);
      });
    });
  }).then(function () {
    status.textContent = 'Offline copy ready on this device.';
  }).catch(function () {
    status.textContent = 'Offline copy could not be prepared. Open this page online again to retry.';
  });
}());
