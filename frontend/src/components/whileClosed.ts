/**
 * For `memo`: a sheet that is closed and stays closed is not drawn again with its screen (a screen that plays changes
 * at every note). It takes its latest settings the moment it opens.
 */
export const staysClosed = (a: { visible: boolean }, b: { visible: boolean }) => !a.visible && !b.visible;
