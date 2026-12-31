# Plexus

<a href="https://joaodiniscosta.github.io/Plexus/"><img src="docs/demo.webp" width="100%" alt="Demo of Plexus: a small ring grows into a glass disc, changing one digit changes the whole glass disc, a file is registered, the same file laid over it cancels out, a changed one does not, and turning the ring takes the page from black to white."></a>

**[Open the app](https://joaodiniscosta.github.io/Plexus/)** or [watch the demo as a video](https://joaodiniscosta.github.io/Plexus/demo.mp4).

**Every file, written in glass.** Plexus works out the fingerprint of a file, writes it on a glass disc, and registers it on a blockchain, so you can prove later that the file existed and hasn't changed.

The file never leaves your device. Only its fingerprint is registered.

## The disc is the fingerprint

Optical memory in silica glass stores data as tiny gratings that turn polarised light. Plexus draws a fingerprint the same way. A SHA-256 fingerprint is 64 hexadecimal digits, and the disc has 64 marks along a spiral, from the middle out. In each mark, 2 bits are the angle of the grating and 2 bits are how much it delays the light, which is what gives it a colour. Nothing is lost, so the fingerprint can be **read back from the glass**.

The colours aren't picked from a palette. They're worked out from 13 wavelengths of light crossing a polariser, the glass and a second polariser (`src/lib/optics.js`).

**Two equal discs cancel out.** To compare files, Plexus lays one disc over the other, turned by a quarter. If the fingerprints are the same, the second undoes what the first did to the light and the colours vanish. If a single character is different, they don't.

**The ring is the light switch.** It's the second polariser. Turn it and the page goes from black to white, and the colours of the glass turn into their opposites.

## Using it

1. **Drop a file.** Plexus tells you whether it's registered. There are no separate modes for registering and checking.
2. **Register it** if it's new. A public note is optional.
3. **Check it later.** The same file gives the same disc. If a file with the same name has changed, Plexus lays the two discs together and shows they don't match.
4. **Save the certificate.** It explains how to check the file without Plexus.

## Running it

```bash
npm install
npm run dev            # with a practice registry, kept in the browser
npm run lint           # ESLint and Prettier
npm test               # the encoding, and the contract on a real local chain
npm run build          # production build in ./dist
npm run test:browser   # the built app, also with a local chain, in a computer's browser and an iPhone's
```

### With a local blockchain

```bash
npm run chain    # in one terminal
npm run deploy   # in another: deploys the contract and writes .env.local
npm run dev
```

### On a public test network

Open [the page that publishes the contract](https://joaodiniscosta.github.io/Plexus/deploy.html) in a browser with a wallet, choose Sepolia or Hoodi, and confirm it there. No private key is typed anywhere, and the page refuses networks where money is real. It ends with the three settings the app needs. Put them in `.env.local`, or in the repository under Settings, Secrets and variables, Actions, Variables.

With those settings the app still starts with the practice registry, so anybody can try it without a wallet, and it offers the real one next to it. Reading needs no wallet. Registering uses the one in the browser.

Without a browser, `RPC_URL=https://... PRIVATE_KEY=0x... npm run deploy` does the same. Use a key that holds nothing but test funds, and don't save it in a file.

Every push to `main` goes through the lint and all the tests, and is published to GitHub Pages if they pass. Settings, Pages needs _GitHub Actions_ as its source.

## Decisions worth knowing

- **Anyone can register, and one fingerprint can have several records.** If only the first counted, somebody watching the network could copy a pending fingerprint and take its place.
- **File names stay out of the chain.** They used to be published with every record, and a file name can say a lot.
- **A registry that doesn't answer is not a verdict.** Plexus never says a file has changed because the network is down.
- **What this proves:** that the file existed by the time of the block, and that an address registered it. It doesn't prove who wrote it.

## Where things are

| Path                           | What it holds                                              |
| ------------------------------ | ---------------------------------------------------------- |
| `contracts/PlexusRegistry.sol` | The registry. Run `npm run compile` after changing it      |
| `src/lib/glass.js`             | From fingerprint to marks, and back                        |
| `src/lib/optics.js`            | What polarised light does on its way through               |
| `src/lib/scope.js`             | The discs and the word, in WebGL                           |
| `src/lib/light.js`             | The angle of the ring, which the whole page follows        |
| `src/chain/`                   | The registry on a network, and the practice one            |
| `src/deploy/`                  | The page that publishes the contract from a wallet         |
| `src/ui/`                      | The stage, the ring, the registered discs, the certificate |

Built with React, Vite and ethers. Type: Anybody by Etcetera Type Company, under the SIL Open Font License (`src/fonts/OFL.txt`).

© João Dinis Costa. All rights reserved: the code is here to be read, not to be reused. See [LICENSE](LICENSE).
