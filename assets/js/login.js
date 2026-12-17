/* Demo sign-in: picks a demo user. Real authentication will be done by the PHP backend. */
App.ready(function () {
  App.$$('[data-role]').forEach(b => b.addEventListener('click', () => { Svc.setCurrentUser(b.dataset.role); location.href = 'index.html'; }));
  App.$('#loginForm').addEventListener('submit', e => { e.preventDefault(); App.toast('This is a demo. Real login will be done by the PHP backend. Please use one of the two buttons above.', 'info', 'Demo only'); });
});
