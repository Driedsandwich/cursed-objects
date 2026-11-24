export class NormalisationError extends Error {
  constructor(
    public readonly source: 'cpsc' | 'nhtsa',
    public readonly field: string,
    message: string,
  ) {
    super(message);
    this.name = 'NormalisationError';
  }
}
