(() => {
  const root = document.getElementById('root')
  const styles = document.createElement('style')
  styles.textContent = `
    .rf-links{display:flex;flex-wrap:wrap;gap:8px 22px;margin-top:22px;color:#d8e4ef;font-size:14px}
    .rf-links a{padding:6px 0}
    .rf-links a:hover{color:var(--lime)}
    form label.rf-agree{display:flex;align-items:flex-start;gap:10px;padding:12px;border-radius:12px;background:#f0f5f7;color:#15283e;font-size:14px;font-weight:500;line-height:1.55;cursor:pointer}
    .rf-agree input[type=checkbox]{appearance:auto;width:19px;height:19px;flex:none;margin:2px 0;accent-color:#075747}
    .rf-agree a{color:#065a4b;text-decoration:underline;text-underline-offset:2px;font-weight:750}
  `
  document.head.append(styles)
  function link(id, title, newTab = false) {
    const a = document.createElement('a')
    a.href = './policies.html#' + id
    a.textContent = title
    if (newTab) {
      a.target = '_blank'
      a.rel = 'noopener'
    }
    return a
  }
  function refresh() {
    const end = root.querySelector('footer .footEnd')
    if (end && !root.querySelector('.rf-links')) {
      const links = document.createElement('div')
      links.className = 'rf-links'
      links.append(link('terms','Terms of service'),link('privacy','Privacy'),
        link('cancellations','Cancellations & refunds'),link('warranty','Repair warranty'),
        link('mechanics','Mechanic terms'),link('support','Support & complaints'))
      end.before(links)
    }
    for (const form of root.querySelectorAll('dialog form')) {
      const kind = form.elements.workshop ? 'mechanic' : form.elements.address ? 'booking' :
        form.querySelector('input[name="phone"]') ? 'customer' : ''
      const current = form.querySelector('.rf-agree')
      if (current && current.dataset.kind === kind) continue
      current?.remove()
      const submit = form.querySelector('button.primary')
      if (!kind || !submit) continue
      const label = document.createElement('label')
      label.className = 'rf-agree'
      label.dataset.kind = kind
      const checkbox = document.createElement('input')
      checkbox.type = 'checkbox'
      checkbox.required = true
      const copy = document.createElement('span')
      copy.append('I agree to the ',link('terms','Terms of Service',true))
      if (kind === 'mechanic') copy.append(' and ',link('mechanics','Mechanic Partner Terms',true))
      if (kind === 'booking') copy.append(', including the ',link('cancellations','cancellation and refund policies',true))
      copy.append('. I’ve read the ',link('privacy','Privacy Notice',true),' and agree to the use of my details for this ',kind === 'booking' ? 'booking.' : 'account.')
      label.append(checkbox,copy)
      submit.before(label)
    }
  }
  new MutationObserver(refresh).observe(root,{childList:true,subtree:true})
  refresh()
})()
