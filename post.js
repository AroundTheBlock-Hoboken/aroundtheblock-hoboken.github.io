(function () {
  "use strict";
  // Paste the "Web app URL" of the Post-a-job script here. While empty, the page only previews.
  const POST_URL = "https://script.google.com/macros/s/AKfycbwgGTtz2FI_Hc4OLOQ0PDM2NsD2TTBaiD6DnRr37UNYNRhwO8nuyXK8Pw43AspVp0tv/exec";
  const form = document.getElementById("post-form"), msg = document.getElementById("msg");
  form.addEventListener("submit", e => {
    e.preventDefault();
    const data = new URLSearchParams(new FormData(form));
    const button = form.querySelector("button");
    if (!POST_URL) { msg.textContent = "Preview only: nothing was sent."; return; }
    button.disabled = true; msg.className = "apply-msg"; msg.textContent = "Sending...";
    fetch(POST_URL, { method: "POST", body: data })
      .then(r => r.json())
      .then(r => {
        if (!r.ok) throw new Error(r.error);
        form.reset(); msg.textContent = "Thanks! We'll review your listing and email you.";
      })
      .catch(err => { msg.className = "apply-msg err"; msg.textContent = err.message || "Something went wrong. Please try again."; })
      .finally(() => { button.disabled = false; });
  });
})();
