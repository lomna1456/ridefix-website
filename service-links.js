(() => {
  const guides = document.getElementById('service-guides')
  const url = new URL(location.href)
  const choice = new Map([
    ['bike-service', ['General service', 'Bike']],
    ['scooty-service', ['General service', 'Scooty']],
    ['puncture-repair', ['Puncture repair']],
    ['oil-change', ['Oil change']]
  ]).get(url.searchParams.get('book'))

  function connect() {
    const catalog = document.querySelector('#services .catalog')
    if (!catalog) return
    observer.disconnect()
    catalog.after(guides)
    if (!choice || document.querySelector('dialog[open]')) return
    const [service, vehicle] = choice
    const button = [...catalog.querySelectorAll('button')].find(
      item => item.querySelector('strong')?.textContent === service
    )
    if (!button) return
    url.searchParams.delete('book')
    history.replaceState(history.state, '', url)
    button.click()
    if (vehicle) requestAnimationFrame(() => {
      const field = document.querySelector('dialog select[name="vehicle"]')
      if (field) field.value = vehicle
    })
  }
  const observer = new MutationObserver(connect)
  observer.observe(document.getElementById('root'), {subtree:true, childList:true})
  connect()
})()
