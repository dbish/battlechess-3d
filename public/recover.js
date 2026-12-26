// An old menu can outlive its arena bundle during an upgrade.
const url = new URL(location.href)
if (!url.searchParams.has('updated')) {
  url.searchParams.set('updated', Date.now())
  location.replace(url)
} else {
  const retry = document.createElement('button')
  retry.textContent = 'Load the latest game'
  retry.style.cssText =
    'position:fixed;inset:40% 15%;z-index:9999;background:#231d18;color:#ffe8b3;font:20px serif'
  retry.onclick = () => location.reload()
  document.body.append(retry)
}
