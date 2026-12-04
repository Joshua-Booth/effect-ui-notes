// A case's layer can't switch the connection off in a story: the browser host
// reads `navigator.onLine`. This makes the browser report offline for one
// story, as a dropped connection does, and the cleanup puts it back.
export const offlineBrowser = () => {
  Object.defineProperty(navigator, "onLine", {
    configurable: true,
    get: () => false,
  });
  window.dispatchEvent(new Event("offline"));
  return () => {
    Reflect.deleteProperty(navigator, "onLine");
    window.dispatchEvent(new Event("online"));
  };
};
