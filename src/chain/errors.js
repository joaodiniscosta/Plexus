/** What can go wrong with a registry, in terms the page can explain. */
export class RegistryError extends Error {
  /** @param code unreachable, missing, tampered, no-wallet, wrong-network, rejected, already, poor or failed */
  constructor(code, cause) {
    super(code, { cause });
    this.code = code;
  }
}
