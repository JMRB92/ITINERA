// Configuración pública del SDK web. No contiene credenciales administrativas.
// La conexión real permanece bloqueada hasta superar las pruebas de integración.
export const firebaseWebConfig = Object.freeze({
  apiKey: "AIzaSyDmkyrhOMcd-S48f0J3cvrWTAvKpls9tIs",
  authDomain: "itinera-33a29.firebaseapp.com",
  projectId: "itinera-33a29",
  storageBucket: "itinera-33a29.firebasestorage.app",
  messagingSenderId: "314391408650",
  appId: "1:314391408650:web:f80f3f9cd76bbe72a6eff3"
});
export const productionEnabled = false;
export const config = productionEnabled ? firebaseWebConfig : null;
export const emulator = false;
