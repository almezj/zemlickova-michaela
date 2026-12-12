// Preview password for the GitHub Pages copy. ponytail: client-side only, it hides the site from
// casual visitors but the public repo stays readable; use Cloudflare Access or similar for real protection.
(() => {
  const HASH = '66d5ba14ce6b8e3809dd856e98b30f1da0a76c6fa734d8a829c6651e7f87c774';
  if (localStorage.gate === HASH) return;
  document.documentElement.classList.add('locked');
  addEventListener('DOMContentLoaded', () => {
    document.body.insertAdjacentHTML('afterbegin', '<form id="gate"><label>password <input type="password" autocomplete="current-password" required autofocus></label><button class="outline">enter</button><p class="note" role="status"></p></form>');
    const f = document.getElementById('gate');
    f.onsubmit = async e => {
      e.preventDefault();
      const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(f.querySelector('input').value)))].map(b => b.toString(16).padStart(2, '0')).join('');
      if (h !== HASH) return f.querySelector('[role=status]').textContent = 'That is not the password.';
      localStorage.gate = h; f.remove(); document.documentElement.classList.remove('locked');
    };
  });
})();
