// Notifiche sul telefono (Web Push): arrivano anche con l'app chiusa. Su Android e computer basta il permesso; su iPhone l'app va prima aggiunta alla schermata Home.
(() => {
  const TX = {
    it: { title: "Notifiche sul telefono", intro: "Gli avvisi arrivano su questo dispositivo anche quando l'app è chiusa.", on: "Attiva le notifiche", off: "Disattiva su questo dispositivo", test: "Invia una prova", active: "Notifiche attive su questo dispositivo", what: "Quali avvisi vuoi ricevere", tour: "Tornei: abbinamenti e risultati", list: "Le mie liste: scadenze e correzioni", org: "Tornei che gestisco: iscritti, liste da controllare, risultati da convalidare", virt: "Partite virtuali", camp: "Campagne", sup: "Segnalazioni", denied: "Le notifiche sono bloccate. Riattivale dalle impostazioni del telefono o del browser per questo sito, poi torna qui.", ios: "Su iPhone e iPad aggiungi prima l'app alla schermata Home: tocca Condividi e poi «Aggiungi alla schermata Home». Apri l'app da lì e attiva le notifiche.", no: "Questo browser non riceve notifiche. Prova con Chrome o con l'app installata.", ok: "Notifiche attivate", gone: "Notifiche disattivate", err: "Attivazione non riuscita. Riprova tra poco.", sent: "Prova inviata: arriva tra qualche secondo", bar: "Vuoi ricevere gli avvisi sul telefono?", later: "Non ora" },
    en: { title: "Phone notifications", intro: "Alerts reach this device even when the app is closed.", on: "Turn on notifications", off: "Turn off on this device", test: "Send a test", active: "Notifications are on for this device", what: "Choose which alerts you get", tour: "Tournaments: pairings and results", list: "My lists: deadlines and corrections", org: "Tournaments I manage: entries, lists to check, results to confirm", virt: "Virtual games", camp: "Campaigns", sup: "Support reports", denied: "Notifications are blocked. Allow them for this site in your phone or browser settings, then come back here.", ios: "On iPhone and iPad, add the app to the Home Screen first: tap Share, then “Add to Home Screen”. Open the app from there and turn on notifications.", no: "This browser cannot receive notifications. Try Chrome or the installed app.", ok: "Notifications turned on", gone: "Notifications turned off", err: "Could not turn on notifications. Try again shortly.", sent: "Test sent: it arrives in a few seconds", bar: "Would you like alerts on your phone?", later: "Not now" },
    fr: { title: "Notifications sur le téléphone", intro: "Les alertes arrivent sur cet appareil même quand l'application est fermée.", on: "Activer les notifications", off: "Désactiver sur cet appareil", test: "Envoyer un essai", active: "Notifications actives sur cet appareil", what: "Choisissez les alertes à recevoir", tour: "Tournois : appariements et résultats", list: "Mes listes : échéances et corrections", org: "Tournois que je gère : inscrits, listes à vérifier, résultats à valider", virt: "Parties virtuelles", camp: "Campagnes", sup: "Signalements", denied: "Les notifications sont bloquées. Autorisez-les pour ce site dans les réglages du téléphone ou du navigateur, puis revenez ici.", ios: "Sur iPhone et iPad, ajoutez d'abord l'application à l'écran d'accueil : touchez Partager puis « Sur l'écran d'accueil ». Ouvrez l'application depuis cet écran et activez les notifications.", no: "Ce navigateur ne reçoit pas de notifications. Essayez Chrome ou l'application installée.", ok: "Notifications activées", gone: "Notifications désactivées", err: "Activation impossible. Réessayez dans un instant.", sent: "Essai envoyé : il arrive dans quelques secondes", bar: "Voulez-vous recevoir les alertes sur votre téléphone ?", later: "Plus tard" },
    es: { title: "Notificaciones en el teléfono", intro: "Los avisos llegan a este dispositivo aunque la app esté cerrada.", on: "Activar las notificaciones", off: "Desactivar en este dispositivo", test: "Enviar una prueba", active: "Notificaciones activas en este dispositivo", what: "Elige qué avisos recibir", tour: "Torneos: emparejamientos y resultados", list: "Mis listas: plazos y correcciones", org: "Torneos que gestiono: inscritos, listas por revisar, resultados por validar", virt: "Partidas virtuales", camp: "Campañas", sup: "Avisos de soporte", denied: "Las notificaciones están bloqueadas. Permítelas para este sitio en los ajustes del teléfono o del navegador y vuelve aquí.", ios: "En iPhone y iPad añade primero la app a la pantalla de inicio: toca Compartir y luego «Añadir a pantalla de inicio». Ábrela desde allí y activa las notificaciones.", no: "Este navegador no recibe notificaciones. Prueba con Chrome o con la app instalada.", ok: "Notificaciones activadas", gone: "Notificaciones desactivadas", err: "No se pudo activar. Inténtalo de nuevo en un momento.", sent: "Prueba enviada: llega en unos segundos", bar: "¿Quieres recibir los avisos en el teléfono?", later: "Ahora no" },
    de: { title: "Benachrichtigungen auf dem Handy", intro: "Meldungen kommen auf diesem Gerät an, auch wenn die App geschlossen ist.", on: "Benachrichtigungen einschalten", off: "Auf diesem Gerät ausschalten", test: "Test senden", active: "Benachrichtigungen sind auf diesem Gerät eingeschaltet", what: "Welche Meldungen möchtest du erhalten", tour: "Turniere: Paarungen und Ergebnisse", list: "Meine Listen: Fristen und Korrekturen", org: "Meine organisierten Turniere: Anmeldungen, Listen, Ergebnisse", virt: "Virtuelle Partien", camp: "Kampagnen", sup: "Support-Meldungen", denied: "Benachrichtigungen sind blockiert. Erlaube sie für diese Seite in den Einstellungen des Handys oder Browsers und komm dann zurück.", ios: "Auf iPhone und iPad füge die App zuerst zum Home-Bildschirm hinzu: Tippe auf Teilen und dann auf „Zum Home-Bildschirm“. Öffne sie von dort und schalte die Benachrichtigungen ein.", no: "Dieser Browser empfängt keine Benachrichtigungen. Versuche es mit Chrome oder der installierten App.", ok: "Benachrichtigungen eingeschaltet", gone: "Benachrichtigungen ausgeschaltet", err: "Einschalten nicht möglich. Versuche es gleich noch einmal.", sent: "Test gesendet: Er kommt in wenigen Sekunden an", bar: "Möchtest du Meldungen auf dein Handy bekommen?", later: "Nicht jetzt" },
  };
  const A = () => window.ADLG_APP, lang = () => (TX[document.documentElement.lang] ? document.documentElement.lang : "en"), t = (k) => TX[lang()][k] || TX.en[k];
  const KEY = "adlg-push", get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const uid = () => { const s = A() && A().session; return s ? s.user.id : null; };
  const can = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const app = () => (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone;
  const active = () => !!uid() && can() && Notification.permission === "granted" && get(KEY) === uid();
  const key8 = (s) => { const b = atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
  async function save() {
    const reg = (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" })); await navigator.serviceWorker.ready;
    const { data: pub, error } = await A().sb.rpc("adlg_push_pub"); if (error || !pub) throw new Error("chiave");
    const opt = { userVisibleOnly: true, applicationServerKey: key8(pub) }; let s;
    try { s = await reg.pushManager.subscribe(opt); } catch (e) { const o = await reg.pushManager.getSubscription(); if (!o) throw e; await o.unsubscribe(); s = await reg.pushManager.subscribe(opt); }
    const j = s.toJSON(); const r = await A().sb.rpc("adlg_push_save", { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_lang: lang() }); if (r.error) throw new Error(r.error.message);
    set(KEY, uid());
  }
  async function on() {
    if (!can()) { A().toast(t(ios() && !app() ? "ios" : "no")); return false; }
    const p = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
    if (p !== "granted") { if (p === "denied") A().toast(t("denied")); return false; }
    try { await save(); A().toast(t("ok")); return true; } catch (e) { console.error(e); A().toast(t("err")); return false; }
  }
  // disattiva su questo dispositivo; all'uscita dall'account si fa prima del logout, così il telefono non riceve più gli avvisi di chi è uscito
  async function off(quiet) {
    const was = active(); set(KEY, null); if (!was) return;
    try { const reg = await navigator.serviceWorker.getRegistration(), s = reg && (await reg.pushManager.getSubscription()); if (s) { await A().sb.rpc("adlg_push_remove", { p_endpoint: s.endpoint }); await s.unsubscribe(); } } catch (e) { console.error(e); }
    if (!quiet) A().toast(t("gone"));
  }
  async function renderBox() {
    const W = document.getElementById("myPushWrap"), B = document.getElementById("myPush"); if (!W || !B) return; W.hidden = !uid(); if (!uid()) return;
    W.querySelector("h2").textContent = "🔔 " + t("title");
    if (!active()) {
      const block = !can() ? t(ios() && !app() ? "ios" : "no") : Notification.permission === "denied" ? t("denied") : "";
      B.innerHTML = `<p>${t("intro")}</p>${block ? `<p class="msg warn">${block}</p>` : `<button type="button" class="pri" id="pushOn">${t("on")}</button>`}`;
      const b = document.getElementById("pushOn"); if (b) b.onclick = async () => { b.disabled = true; await on(); renderBox(); }; return;
    }
    const { data } = await A().sb.rpc("adlg_push_prefs"); const no = new Set(data || []); const extra = window.ADLG_SFIDA_ON && window.ADLG_SFIDA_ON(), camp = window.ADLG_CAMP_ON && window.ADLG_CAMP_ON();
    const cats = ["tour", "list", "org", ...(extra ? ["virt"] : []), ...(camp ? ["camp"] : []), "sup"];
    B.innerHTML = `<p>✅ ${t("active")}</p><fieldset class="pushcats"><legend>${t("what")}</legend>${cats.map((c) => `<label><input type="checkbox" data-pcat="${c}"${no.has(c) ? "" : " checked"}> ${t(c)}</label>`).join("")}</fieldset>
      <p class="row wrapr"><button type="button" id="pushTest">${t("test")}</button><button type="button" class="lnk" id="pushOff">${t("off")}</button></p>`;
    B.querySelectorAll("[data-pcat]").forEach((c) => (c.onchange = async () => { c.checked ? no.delete(c.dataset.pcat) : no.add(c.dataset.pcat); const r = await A().sb.rpc("adlg_push_prefs_set", { p_off: [...no] }); if (r.error) A().toast(t("err")); }));
    document.getElementById("pushTest").onclick = async () => { const r = await A().sb.rpc("adlg_push_test"); A().toast(t(r.error ? "err" : "sent")); };
    document.getElementById("pushOff").onclick = async () => { await off(); renderBox(); };
  }
  // a ogni accesso si rinnova l'iscrizione (il telefono può cambiarla); nell'app installata si propone una sola volta di attivarle
  async function session() {
    if (!uid() || !can()) return;
    if (active()) return save().catch((e) => console.error(e));
    if (!app() || Notification.permission !== "default" || get("adlg-push-ask") || document.getElementById("pushBar")) return;
    const bar = document.createElement("div"); bar.id = "pushBar"; bar.className = "updbar noprint"; bar.setAttribute("role", "status");
    bar.innerHTML = `<span>🔔 ${t("bar")}</span><button type="button" class="pri">${t("on")}</button><button type="button" class="lnk">${t("later")}</button>`;
    const [y, n] = bar.querySelectorAll("button"), end = () => { set("adlg-push-ask", "1"); bar.remove(); }; y.onclick = () => { end(); on().then(renderBox); }; n.onclick = end; document.body.appendChild(bar);
  }
  if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", (e) => { const u = e.data && e.data.adlgOpen; if (/^#/.test(u || "")) location.hash = u; });
  window.ADLG_PUSH = { on, off, active, renderBox, session, t };
})();
