// Resultaatkaart met sterren na een poging (issue #12). Bruikbaar op het grote scherm (#29).
import './result-card.css';

/**
 * Maakt een resultaatvenster (native <dialog>, dus focus en Escape werken vanzelf).
 *
 * @param {{ onRetry?: () => void, onNext?: () => void }} [options]
 * @returns {{ show: (score: import('./stars.js').Score, mission: import('./missions.js').Mission, options?: { hasNext?: boolean, reason?: string }) => void, notice: (text: string) => void, hide: () => void, element: HTMLDialogElement }}
 */
export function createResultCard({ onRetry, onNext } = {}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'da-result';
  dialog.setAttribute('aria-labelledby', 'da-result-title');
  document.body.append(dialog);

  // Klik op de achtergrond sluit het venster.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  const button = (label, variant, onClick) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `da-result__button da-result__button--${variant}`;
    el.textContent = label;
    el.addEventListener('click', () => {
      dialog.close();
      onClick?.();
    });
    return el;
  };

  const show = (score, mission, { hasNext = false, reason = '' } = {}) => {
    const title = document.createElement('h2');
    title.id = 'da-result-title';
    const won = mission.challenge ? 'Uitdaging gelukt!' : 'Missie gelukt!';
    title.textContent = score.success ? won : 'Nog niet gelukt';

    const subtitle = document.createElement('p');
    subtitle.className = 'da-result__subtitle';
    subtitle.textContent = `${mission.title} · poging ${score.attempt}`;

    const stars = document.createElement('div');
    stars.className = 'da-result__stars';
    stars.setAttribute('role', 'img');
    stars.setAttribute('aria-label', `${score.stars} van 3 sterren`);
    for (let i = 0; i < 3; i += 1) {
      const star = document.createElement('span');
      star.className = 'da-result__star';
      star.textContent = '★';
      if (i < score.stars) {
        star.classList.add('is-earned');
        star.style.animationDelay = `${150 + i * 180}ms`;
      }
      stars.append(star);
    }

    const list = document.createElement('ul');
    list.className = 'da-result__criteria';
    for (const criterion of score.criteria) {
      const item = document.createElement('li');
      item.classList.toggle('is-met', score.success && criterion.met);
      item.textContent = criterion.label;
      list.append(item);
    }

    const tip = document.createElement('p');
    tip.className = 'da-result__tip';
    tip.textContent = score.success
      ? score.stars < 3
        ? 'Lukt het met nog meer sterren?'
        : 'Perfect! Alle sterren verdiend.'
      : `💡 ${mission.hint}`;
    // Een eigen uitleg (bv. "Je hebt 2 van de 3 munten") komt ervoor.
    if (reason) tip.textContent = score.success ? reason : `${reason} ${tip.textContent}`;

    const actions = document.createElement('div');
    actions.className = 'da-result__actions';
    actions.append(button(score.success ? 'Sluiten' : 'Opnieuw', 'secondary', onRetry));
    // Na een uitdaging is er geen "volgende missie".
    if (score.success && hasNext && !mission.challenge)
      actions.append(button('Volgende missie', 'primary', onNext));
    if (!score.success) actions.lastElementChild.className += ' da-result__button--primary';

    dialog.replaceChildren(title, subtitle, stars, list, tip, actions);
    if (!dialog.open) dialog.showModal();
    actions.lastElementChild.focus();
  };

  /** Popup zolang het programma nog niet af is. */
  const notice = (text) => {
    const title = document.createElement('h2');
    title.id = 'da-result-title';
    title.textContent = 'Nog niet klaar';
    const body = document.createElement('p');
    body.className = 'da-result__notice';
    body.textContent = text;
    const actions = document.createElement('div');
    actions.className = 'da-result__actions';
    actions.append(button('Oké', 'primary'));
    dialog.replaceChildren(title, body, actions);
    if (!dialog.open) dialog.showModal();
    actions.lastElementChild.focus();
  };

  return { show, notice, hide: () => dialog.close(), element: dialog };
}
