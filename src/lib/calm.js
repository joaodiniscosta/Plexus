// How much moves on the page. public/first.js decides it before anything is drawn.
const { dataset } = document.documentElement;
export const calm = () => "calm" in dataset;
/** Whether there is a choice to offer: only to people whose system asks for less motion. */
export const asksCalm = () => "asksCalm" in dataset;
export function setCalm(less) {
  try {
    localStorage.setItem("less-motion", less ? "yes" : "no");
  } catch {
    return;
  }
  location.reload();
}
