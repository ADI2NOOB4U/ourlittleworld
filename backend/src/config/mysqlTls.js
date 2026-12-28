import { X509Certificate } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

export function validateMysqlCaCertificate(caContents, label = 'MYSQL_SSL_CA') {
  const contents = Buffer.isBuffer(caContents) ? caContents.toString('utf8') : caContents;
  const pemPattern = /-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g;
  const pemCertificates = contents.match(pemPattern);
  if (!pemCertificates?.length || contents.replace(pemPattern, '').trim()) {
    throw new Error(`${label} must contain one or more PEM-encoded certificates only.`);
  }

  let certificates;
  try {
    certificates = pemCertificates.map((certificate) => new X509Certificate(certificate));
  } catch (cause) {
    throw new Error(`${label} contains a malformed PEM certificate.`, { cause });
  }

  if (certificates.some((certificate) => !certificate.ca)) {
    throw new Error(`${label} must contain CA certificates.`);
  }

  const now = Date.now();
  const hasCurrentlyValidCertificate = certificates.some((certificate) => (
    Date.parse(certificate.validFrom) <= now && now <= Date.parse(certificate.validTo)
  ));
  if (!hasCurrentlyValidCertificate) {
    throw new Error(`${label} does not contain a currently valid CA certificate.`);
  }

  return caContents;
}

export function buildMysqlTlsOptions({ enabled, caPath }, basePath = process.cwd()) {
  if (!enabled) return undefined;

  const options = {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: true,
  };
  if (caPath) {
    const resolvedCaPath = path.isAbsolute(caPath) ? caPath : path.resolve(basePath, caPath);
    options.ca = validateMysqlCaCertificate(readFileSync(resolvedCaPath), 'MYSQL_SSL_CA');
  }
  return options;
}
