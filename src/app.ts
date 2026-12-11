import { colorToken, normalizeDay, readingsUrl, type Day } from "./lib/readings";
import { formatClock, formatHungarianDate, liturgicalDateKey } from "./lib/time";

const TICK_MS = 5_000;

const EMPTY_READINGS = "A mai olvasmányok nem érhetők el.";

/**
 * The clock shell. It paints the time and date synchronously, then asks
 * upstream for the Budapest day's file and fills the readings when it arrives.
 * A failed fetch never touches the clock; the readings region says the day is
 * unavailable. Retry, midnight and caching belong to the fetch-policy ticket.
 */
export function startApp(): void {
  const clock = document.querySelector<HTMLElement>("#clock");
  const date = document.querySelector<HTMLElement>("#date");
  const readings = document.querySelector<HTMLElement>("#readings");
  const colourDot = document.querySelector<HTMLElement>("#liturgical-colour");
  if (clock === null || date === null || readings === null || colourDot === null) {
    throw new Error("clock markup missing");
  }

  const paintTime = (): void => {
    const now = new Date();
    clock.textContent = formatClock(now);
    date.textContent = formatHungarianDate(now);
  };

  const renderEmpty = (): void => {
    const message = document.createElement("p");
    message.className = "readings-empty";
    message.textContent = EMPTY_READINGS;
    readings.replaceChildren(message);
  };

  const renderDay = (day: Day): void => {
    colourDot.dataset["token"] = colorToken(day.color);

    if (day.groups.length === 0) {
      renderEmpty();
      return;
    }

    const blocks = day.groups.map((group) => {
      const block = document.createElement("div");
      block.className = "reading-group";

      if (group.title.length > 0) {
        const title = document.createElement("p");
        title.className = "reading-title";
        title.textContent = group.title;
        block.append(title);
      }

      const list = document.createElement("ul");
      list.className = "reading-list";
      for (const reading of group.readings) {
        const item = document.createElement("li");
        item.className = "reading-item";

        const kind = document.createElement("span");
        kind.className = "reading-kind";
        kind.textContent = reading.kind;

        const reference = document.createElement("span");
        reference.className = "reading-ref";
        reference.textContent = reading.ref;

        item.append(kind, " ", reference);
        list.append(item);
      }

      block.append(list);
      return block;
    });

    readings.replaceChildren(...blocks);
  };

  const loadDay = async (dayKey: string): Promise<void> => {
    try {
      const response = await fetch(readingsUrl(dayKey));
      if (!response.ok) throw new Error(`readings request failed: ${response.status}`);
      const raw: unknown = await response.json();
      renderDay(normalizeDay(raw, dayKey));
    } catch {
      renderEmpty();
    }
  };

  paintTime();
  window.setInterval(paintTime, TICK_MS);
  void loadDay(liturgicalDateKey(new Date()));
}
