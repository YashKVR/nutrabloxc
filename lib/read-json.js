/** @param {Response} response */
export async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return { error: 'The server sent an unexpected response.' };
  }
}

export const SERVER_UNREACHABLE = 'Could not reach the server. Try again.';
