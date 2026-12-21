// Box & bow's sub-sections fold on a phone and stay open on a desktop (#15). On a phone each
// heading's text becomes a toggle button; on a desktop the button is removed so nothing does nothing.

/** Each section holds one h3 and one .sub-body (with an id). */
export function mountAccordions(sections, query = '(max-width: 40rem)') {
  const mq = window.matchMedia(query);
  const apply = () => {
    for (const section of sections) {
      const heading = section.querySelector('h3');
      const body = section.querySelector('.sub-body');
      if (mq.matches) fold(heading, body);
      else unfold(heading, body);
    }
  };
  mq.addEventListener('change', apply);
  apply();
}

function fold(heading, body) {
  if (heading.querySelector('button')) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.append(...heading.childNodes);
  button.setAttribute('aria-controls', body.id);
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    body.hidden = !open;
  });
  const hadFocus = body.contains(document.activeElement);
  heading.replaceChildren(button);
  body.hidden = true;
  // Never leave keyboard focus on something that just disappeared.
  if (hadFocus) button.focus();
}

function unfold(heading, body) {
  const button = heading.querySelector('button');
  if (button) {
    const hadFocus = button === document.activeElement;
    heading.replaceChildren(...button.childNodes);
    if (hadFocus) {
      heading.tabIndex = -1;
      heading.focus();
    }
  }
  body.hidden = false;
}
