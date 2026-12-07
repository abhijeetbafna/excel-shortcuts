try {
  if (localStorage.getItem('excel_shortcut_keys_theme') === 'dark') {
    document.documentElement.classList.add('dark');
  }
} catch {}
