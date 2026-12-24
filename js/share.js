const button = document.querySelector('[data-share]');
button?.addEventListener('click', async () => {
  const data = { title: document.title, url: location.href };
  try {
    if (navigator.share) return await navigator.share(data);
    await navigator.clipboard.writeText(data.url);
    button.textContent = 'Link copied';
  } catch (error) {
    if (error.name !== 'AbortError') button.textContent = 'Copy the address bar link';
  }
});
