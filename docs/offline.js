(function () {
  'use strict';

  var status = document.getElementById('offline-status');
  if (!('serviceWorker' in navigator)) {
    status.textContent = 'Offline launch is not supported in this browser.';
    return;
  }

  status.textContent = 'Preparing offline access…';
  navigator.serviceWorker.register('./service-worker.js').then(function () {
    return navigator.serviceWorker.ready;
  }).then(function () {
    status.textContent = 'Offline copy ready on this device.';
  }).catch(function () {
    status.textContent = 'Offline copy could not be prepared. Open this page online again to retry.';
  });
}());
