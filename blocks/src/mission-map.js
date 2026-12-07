// Levelkaart en missie-uitleg (issue #11). Gewone DOM, geen framework.
import { isUnlocked, loadProgress, MISSIONS } from './missions.js';
import { createChallenge } from './challenge.js';
import { starGoals } from './stars.js';
import './mission-map.css';

const starsText = (count) => '★'.repeat(count) + '☆'.repeat(3 - count);

/**
 * Toont de levelkaart: één kaartje per missie plus "Vrij spel".
 * Gesloten missies (vorige nog niet gehaald) kan je niet kiezen.
 * Met `setChallenge(level)` komt er een kaartje "Uitdaging" bij, dat altijd open is.
 *
 * @param {HTMLElement} container
 * @param {{ onSelect: (mission: import('./missions.js').Mission | null) => void, unlockAll?: boolean }} options
 * @returns {{ update: (progress?: Record<string, number>) => void, select: (id: string | null) => void, setChallenge: (level: object) => import('./missions.js').Mission }}
 */
export function createMissionMap(container, { onSelect, unlockAll = false }) {
  const list = document.createElement('ol');
  list.className = 'da-map';
  container.replaceChildren(list);

  let selected = null;
  let challenge = null;
  let progress = loadProgress();

  const select = (id) => {
    const isChallenge = Boolean(challenge) && id === challenge.id;
    const mission = isChallenge ? challenge : (MISSIONS.find((m) => m.id === id) ?? null);
    if (mission && !isChallenge && !unlockAll && !isUnlocked(mission.id, progress)) return;
    selected = mission?.id ?? null;
    render();
    onSelect(mission);
  };

  const card = ({ id, number, title, subtitle, stars, locked }) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'da-map__card';
    button.disabled = locked;
    button.setAttribute('aria-pressed', String(selected === id));
    if (selected === id) button.classList.add('is-selected');
    if (stars > 0) button.classList.add('is-done');

    const badge = document.createElement('span');
    badge.className = 'da-map__number';
    badge.textContent = locked ? '🔒' : number;

    const text = document.createElement('span');
    text.className = 'da-map__text';
    const name = document.createElement('strong');
    name.textContent = title;
    const sub = document.createElement('small');
    sub.textContent = subtitle;
    text.append(name, sub);

    button.append(badge, text);
    if (stars !== null) {
      const starEl = document.createElement('span');
      starEl.className = 'da-map__stars';
      starEl.textContent = starsText(stars);
      starEl.setAttribute('aria-label', `${stars} van 3 sterren`);
      button.append(starEl);
    }

    button.addEventListener('click', () => select(id));
    item.append(button);
    return item;
  };

  const render = () => {
    list.replaceChildren(
      ...MISSIONS.map((mission, index) =>
        card({
          id: mission.id,
          number: String(index + 1),
          title: mission.title,
          subtitle: mission.learns,
          stars: progress[mission.id] ?? 0,
          locked: !unlockAll && !isUnlocked(mission.id, progress),
        }),
      ),
      ...(challenge
        ? [
            card({
              id: challenge.id,
              number: '🎯',
              title: challenge.title,
              subtitle: challenge.learns,
              stars: progress[challenge.id] ?? 0,
              locked: false,
            }),
          ]
        : []),
      card({
        id: null,
        number: '∞',
        title: 'Vrij spel',
        subtitle: 'Alle blokjes',
        stars: null,
        locked: false,
      }),
    );
    showSelected();
  };

  // Op gsm: schuif de gekozen missie in beeld.
  const showSelected = () => {
    const card = list.querySelector('.is-selected');
    if (!card) return;
    const offset = card.getBoundingClientRect().left - list.getBoundingClientRect().left;
    if (offset < 0 || offset + card.offsetWidth > list.clientWidth) {
      list.scrollLeft += offset - 12;
    }
  };

  render();

  return {
    /** Herteken de kaart, bv. na `completeMission()`. */
    update(newProgress = loadProgress()) {
      progress = newProgress;
      render();
    },
    /** Kies een missie via code (null = vrij spel). */
    select,
    /** Zet een level uit de level creator als "Uitdaging" op de kaart en geeft ze terug. */
    setChallenge(level) {
      challenge = createChallenge(level);
      render();
      return challenge;
    },
  };
}

/**
 * Toont de opdracht van de gekozen missie, met een tip die je kan openklappen.
 * Een klik op de titel klapt de opdracht dicht, zodat je de 3D-wereld beter ziet.
 * @param {HTMLElement} container
 * @returns {{ show: (mission: import('./missions.js').Mission | null) => void }}
 */
export function createMissionBrief(container) {
  const box = document.createElement('section');
  box.className = 'da-brief';
  container.replaceChildren(box);

  // Blijft zo staan als je van missie wisselt.
  let open = true;

  /** Titel als knop, met de rest van de opdracht eronder. */
  const render = (name, ...content) => {
    const title = document.createElement('h2');
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'da-brief__toggle';
    toggle.textContent = name;
    title.append(toggle);
    const body = document.createElement('div');
    body.append(...content);
    const update = () => {
      body.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
    };
    toggle.addEventListener('click', () => {
      open = !open;
      update();
    });
    update();
    box.replaceChildren(title, body);
  };

  const show = (mission) => {
    if (!mission) {
      const goal = document.createElement('p');
      goal.textContent = 'Alle blokjes zijn beschikbaar. Bouw wat je wil!';
      render('Vrij spel', goal);
      return;
    }
    const index = MISSIONS.indexOf(mission) + 1;
    const name = mission.challenge ? mission.title : `Missie ${index}: ${mission.title}`;
    const goal = document.createElement('p');
    goal.className = 'da-brief__goal';
    goal.textContent = mission.goal;
    const hint = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = '💡 Tip';
    const hintText = document.createElement('p');
    hintText.textContent = mission.hint;
    hint.append(summary, hintText);
    const stars = document.createElement('ul');
    stars.className = 'da-brief__stars';
    stars.setAttribute('aria-label', 'Zo haal je de sterren');
    starGoals(mission).forEach((text, i) => {
      const item = document.createElement('li');
      const star = document.createElement('span');
      star.className = 'da-brief__star';
      star.textContent = '★'.repeat(i + 1);
      item.append(star, ` ${text}`);
      stars.append(item);
    });
    render(name, goal, stars, hint);
  };

  show(null);
  return { show };
}
