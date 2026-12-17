import { registerDecorator, type ValidationOptions } from 'class-validator';

export function MaxByteLength(
  max: number,
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string): void {
    registerDecorator({
      name: 'maxByteLength',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          return (
            typeof value !== 'string' || Buffer.byteLength(value, 'utf8') <= max
          );
        },
        defaultMessage(): string {
          return `${propertyName} must be at most ${max} bytes`;
        },
      },
    });
  };
}
