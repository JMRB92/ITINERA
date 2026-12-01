// No se habilita caché hasta consentimiento explícito; no se cachean publicaciones privadas.
const button=document.getElementById('offline-enable');const status=document.getElementById('offline-status');
if(button)button.onclick=async()=>{try{if(!('serviceWorker'in navigator))throw Error('Navegador sin soporte');await navigator.serviceWorker.register(new URL('../sw.js',import.meta.url));status.textContent='Registro solicitado. La instalación offline requiere comprobar el navegador.';}catch(e){status.textContent=e.message;}};
