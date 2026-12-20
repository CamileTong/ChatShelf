import 'fake-indexeddb/auto'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'
import { createChannel, createMessage, db } from './db'

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, vi.fn()] }),
}))

afterEach(async () => {
  cleanup()
  vi.restoreAllMocks()
  window.history.replaceState(null, '', '/')
  await Promise.all([db.messages.clear(), db.channels.clear()])
})

async function seedChat(alias: string) {
  const channel = await createChannel({
    name: alias,
    alias,
    selfProfile: { name: 'Me' },
    otherProfile: { name: 'Coach' },
  })
  await createMessage(channel.id, `Older ${alias} note`, 'self')
  await createMessage(channel.id, `Latest ${alias} note`, 'self')
  return channel
}

it('scrolls to the latest messages on entry, including a switch to a chat of equal length', async () => {
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(600)
  const first = await seedChat('fitness')
  const second = await seedChat('reading')
  window.history.replaceState(null, '', `/chat/${first.id}`)
  const { container } = render(<App />)

  await screen.findByText('Latest fitness note')
  const firstList = container.querySelector('.message-list')!
  await waitFor(() => expect(firstList.scrollTop).toBe(600))
  firstList.scrollTop = 0

  act(() => {
    window.history.pushState(null, '', `/chat/${second.id}`)
    window.dispatchEvent(new PopStateEvent('popstate'))
  })

  await screen.findByText('Latest reading note')
  await waitFor(() => expect(container.querySelector('.message-list')?.scrollTop).toBe(600))
})

it('scrolls back to the bottom after sending from the chat', async () => {
  const scrollHeight = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(600)
  const channel = await seedChat('fitness')
  window.history.replaceState(null, '', `/chat/${channel.id}`)
  const { container } = render(<App />)

  await screen.findByText('Latest fitness note')
  const list = container.querySelector('.message-list')!
  list.scrollTop = 0
  scrollHeight.mockReturnValue(800)

  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'New fitness note' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))

  await screen.findByText('New fitness note')
  await waitFor(() => expect(list.scrollTop).toBe(800))
})
