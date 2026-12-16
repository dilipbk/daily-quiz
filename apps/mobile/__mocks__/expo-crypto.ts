// Jest picks this up for every test: jest-expo's own mock makes no random values.
export const randomUUID = () => crypto.randomUUID();
export const getRandomValues = (array: Uint8Array<ArrayBuffer>) => crypto.getRandomValues(array);
