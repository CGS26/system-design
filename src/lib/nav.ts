export const NAV = [
  ["Learn", "/learn"], ["Playground", "/playground"], ["Labs", "/labs"], ["Case studies", "/cases"],
  ["Cheat sheet", "/cheatsheet"], ["Estimator", "/estimate"], ["Practice", "/practice"],
] as const;
/** Listed in the menu and footer, where there is room. */
export const NAV_ALL = [...NAV, ["Learning paths", "/paths"], ["Glossary", "/glossary"]] as const;
