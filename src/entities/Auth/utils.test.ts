import RequestError from '../Route/error'
import { resolveVerifyOptions, verifySigner } from './utils'

describe('verifySigner', () => {
  describe('when the metadata is a deliberate, ordinary call', () => {
    it.each([
      ['empty metadata', {}],
      ['undefined metadata', undefined],
      [
        'an ordinary explorer signer with no intent',
        { signer: 'dcl:explorer' },
      ],
      [
        'a deliberate, non-handshake intent',
        { signer: 'dcl:explorer', intent: 'dcl:builder:change-permissions' },
      ],
      ['a non-string intent', { signer: 'dcl:explorer', intent: 42 }],
    ])('returns true for %s', (_name, metadata) => {
      expect(
        verifySigner(metadata as Record<string, unknown> | undefined)
      ).toBe(true)
    })
  })

  describe('when the metadata names the scene signer', () => {
    it.each([
      ['its canonical spelling', { signer: 'decentraland-kernel-scene' }],
      ['a re-cased value', { signer: 'Decentraland-Kernel-Scene' }],
      ['a re-spelled key', { Signer: 'decentraland-kernel-scene' }],
    ])('throws a 400 for %s', (_name, metadata) => {
      expect(() => verifySigner(metadata)).toThrow(RequestError)
      expect(() => verifySigner(metadata)).toThrow('Invalid signer')
    })
  })

  describe('when the metadata declares the explorer comms-handshake intent', () => {
    it.each([
      [
        'its canonical spelling, with the explorer signer',
        { signer: 'dcl:explorer', intent: 'dcl:explorer:comms-handshake' },
      ],
      [
        'a re-cased value',
        { signer: 'dcl:explorer', intent: 'DCL:Explorer:Comms-Handshake' },
      ],
      [
        'a re-spelled key',
        { signer: 'dcl:explorer', Intent: 'dcl:explorer:comms-handshake' },
      ],
    ])('throws a 400 for %s', (_name, metadata) => {
      expect(() => verifySigner(metadata)).toThrow(RequestError)
      expect(() => verifySigner(metadata)).toThrow('Invalid signer')
    })
  })
})

describe('resolveVerifyOptions', () => {
  it('defaults the metadata validator to verifySigner', () => {
    const { metadataValidator } = resolveVerifyOptions()
    expect(metadataValidator).toBe(verifySigner)
  })

  it('keeps an explicit metadataValidator over the default', () => {
    const custom = () => true
    const { metadataValidator } = resolveVerifyOptions({
      metadataValidator: custom,
    })
    expect(metadataValidator).toBe(custom)
  })

  it('honours the legacy verifyMetadataContent alias when no metadataValidator is given', () => {
    const legacy = () => true
    const { metadataValidator } = resolveVerifyOptions({
      verifyMetadataContent: legacy,
    })
    expect(metadataValidator).toBe(legacy)
  })
})
