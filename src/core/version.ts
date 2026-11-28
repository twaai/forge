/** The single source of truth for the app version.

    The window title, the agent system prompt, the HTTP user agent, the
    executable name read from here, so a release is one edit instead of a hunt
    through the tree. `APP_VERSION` names the release; `DATA_VERSION` names the
    stable user-data folder and normally stays the same between releases. */
export const APP_VERSION = '3.3.0';

/** the name the window and the app call themselves */
export const APP_LABEL = `FORGE ${APP_VERSION.slice(0, 3)}`;

/** the data folder: `%APPDATA%\Forge` on Windows, `forge` elsewhere */
export const DATA_VERSION = 'Forge';

/** the older folders a 3.3 install inherits from, newest first */
export const LEGACY_DATA_VERSIONS: string[] = ['3.3', '3.2', '3.1'];
