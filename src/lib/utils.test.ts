import { describe, it, expect } from 'vitest'
import { cn } from './utils/cn'

describe('cn', () => {
  it('joins class names with spaces', () => {
    expect(cn('btn', 'btn-primary')).toBe('btn btn-primary')
  })

  it('filters out falsy values', () => {
    expect(cn('a', undefined, null, false, '', 'b')).toBe('a b')
  })

  it('returns empty string when no classes', () => {
    expect(cn()).toBe('')
  })

  it('does not dedupe classes', () => {
    expect(cn('a', 'a')).toBe('a a')
  })
})

