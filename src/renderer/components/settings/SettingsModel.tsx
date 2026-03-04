import React, { useState, useRef, useMemo } from 'react';
import { i18nService } from '../../services/i18n';
import { encryptWithPassword, decryptWithPassword, decryptSecret, type EncryptedPayload, type PasswordEncryptedPayload } from '../../services/encryption';
import { APP_ID, EXPORT_FORMAT_TYPE, EXPORT_PASSWORD } from '../../constants/app';
import { type AppConfig, getVisibleProviders } from '../../config';

type ProvidersConfig = NonNullable<AppConfig['providers']>;
type ProviderConfig = ProvidersConfig[string];
type Model = NonNullable<ProviderConfig['models']>[number];

const providerKeys = [
  'openai', 'gemini', 'anthropic', 'deepseek', 'moonshot',
  'zhipu', 'minimax', 'qwen', 'openrouter', 'ollama', 'custom',
] as const;

type ProviderType = (typeof providerKeys)[number];

const providerMeta: Record<ProviderType, { label: string; icon: React.ReactNode }> = {
  openai: {
    label: 'OpenAI',
    icon: <svg fill="#10A37F" fillRule="evenodd" height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><path d="M9.205 8.658v-2.26c0-0.19 0.072-0.333 0.238-0.428l4.543-2.616c0.619-0.357 1.356-0.523 2.117-0.523 2.854 0 4.662 2.212 4.662 4.566 0 0.167 0 0.357-0.024 0.547l-4.71-2.759a0.797 0.797 0 0 0-0.856 0l-5.97 3.473z m10.609 8.8v-5.398c0-0.333-0.143-0.57-0.429-0.737l-5.97-3.473 1.95-1.118a0.433 0.433 0 0 1 0.476 0l4.543 2.617c1.309 0.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163z m-12.012-4.755l-1.95-1.142c-0.167-0.095-0.239-0.238-0.239-0.428v-5.234c0-2.545 1.95-4.472 4.591-4.472 1 0 1.927 0.333 2.712 0.928l-4.686 2.712c-0.285 0.166-0.428 0.404-0.428 0.737v6.898z m4.198 2.425l-2.795-1.57v-3.33l2.795-1.57 2.795 1.57v3.33l-2.795 1.57z m1.796 7.23c-1 0-1.927-0.332-2.712-0.927l4.686-2.712c0.285-0.166 0.428-0.404 0.428-0.737v-6.898l1.974 1.142c0.167 0.095 0.238 0.238 0.238 0.428v5.233c0 2.545-1.974 4.472-4.614 4.472z m-5.637-5.303l-4.544-2.617c-1.308-0.761-2.188-2.378-2.188-3.948a4.482 4.482 0 0 1 2.783-4.163v5.423c0 0.333 0.143 0.571 0.428 0.738l5.947 3.449-1.95 1.118a0.432 0.432 0 0 1-0.476 0z m-0.262 3.9c-2.688 0-4.662-2.021-4.662-4.519 0-0.19 0.024-0.38 0.047-0.57l4.686 2.71c0.286 0.167 0.571 0.167 0.856 0l5.97-3.448v2.26c0 0.19-0.07 0.333-0.237 0.428l-4.543 2.616c-0.619 0.357-1.356 0.523-2.117 0.523z m5.899 2.83a5.947 5.947 0 0 0 5.827-4.756c2.664-0.69 4.377-3.189 4.377-5.733 0-1.665-0.713-3.282-1.998-4.448 0.119-0.5 0.19-0.999 0.19-1.498 0-3.401-2.759-5.947-5.946-5.947-0.642 0-1.26 0.095-1.88 0.31a5.962 5.962 0 0 0-4.161-1.713 5.947 5.947 0 0 0-5.827 4.757c-2.665 0.69-4.378 3.188-4.378 5.733 0 1.666 0.713 3.283 1.998 4.448-0.119 0.5-0.19 1-0.19 1.499 0 3.401 2.759 5.946 5.946 5.946 0.642 0 1.26-0.095 1.88-0.309a5.96 5.96 0 0 0 4.162 1.713z" /></svg>,
  },
  gemini: {
    label: 'Gemini',
    icon: <svg fill="#8B5CF6" fillRule="evenodd" height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><path d="M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z" /></svg>,
  },
  anthropic: {
    label: 'Anthropic',
    icon: <svg fill="#D4A574" fillRule="evenodd" height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><path d="M9.218 2h2.402l4.38 10.987h-2.402z m-4.839 0h2.512l4.38 10.987h-2.451l-0.895-2.308h-4.58l-0.896 2.307h-2.449l4.38-10.985z m2.755 6.64l-1.499-3.863-1.498 3.863z" /></svg>,
  },
  deepseek: {
    label: 'DeepSeek',
    icon: <svg fill="#4D6BFE" fillRule="evenodd" height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><path d="M23.748 4.482c-0.254-0.124-0.364 0.113-0.512 0.234-0.051 0.039-0.094 0.09-0.137 0.136-0.372 0.397-0.806 0.657-1.373 0.626-0.829-0.046-1.537 0.214-2.163 0.848-0.133-0.782-0.575-1.248-1.247-1.548-0.352-0.156-0.708-0.311-0.955-0.65-0.172-0.241-0.219-0.51-0.305-0.774-0.055-0.16-0.11-0.323-0.293-0.35-0.2-0.031-0.278 0.136-0.356 0.276-0.313 0.572-0.434 1.202-0.422 1.84 0.027 1.436 0.633 2.58 1.838 3.393 0.137 0.093 0.172 0.187 0.129 0.323-0.082 0.28-0.18 0.552-0.266 0.833-0.055 0.179-0.137 0.217-0.329 0.14a5.526 5.526 0 0 1-1.736-1.18c-0.857-0.828-1.631-1.742-2.597-2.458a11.365 11.365 0 0 0-0.689-0.471c-0.985-0.957 0.13-1.743 0.388-1.836 0.27-0.098 0.093-0.432-0.779-0.428-0.872 0.004-1.67 0.295-2.687 0.684a3.055 3.055 0 0 1-0.465 0.137 9.597 9.597 0 0 0-2.883-0.102c-1.885 0.21-3.39 1.102-4.497 2.623-1.33 1.828-1.643 3.906-1.26 6.072 0.403 2.284 1.569 4.175 3.36 5.653 1.858 1.533 3.997 2.284 6.438 2.14 1.482-0.085 3.133-0.284 4.994-1.86 0.47 0.234 0.962 0.327 1.78 0.397 0.63 0.059 1.236-0.03 1.705-0.128 0.735-0.156 0.684-0.837 0.419-0.961-2.155-1.004-1.682-0.595-2.113-0.926 1.096-1.296 2.746-2.642 3.392-7.003 0.05-0.347 0.007-0.565 0-0.845-0.004-0.17 0.035-0.237 0.23-0.256a4.173 4.173 0 0 0 1.545-0.475c1.396-0.763 1.96-2.015 2.093-3.517 0.02-0.23-0.004-0.467-0.247-0.588z m-12.167 13.518c-2.089-1.642-3.102-2.183-3.52-2.16-0.392 0.024-0.321 0.471-0.235 0.763 0.09 0.288 0.207 0.486 0.371 0.739 0.114 0.167 0.192 0.416-0.113 0.603-0.673 0.416-1.842-0.14-1.897-0.167-1.361-0.802-2.5-1.86-3.301-3.307-0.774-1.393-1.224-2.887-1.298-4.482-0.02-0.386 0.093-0.522 0.477-0.592a4.696 4.696 0 0 1 1.529-0.039c2.132 0.312 3.946 1.265 5.468 2.774 0.868 0.86 1.525 1.887 2.202 2.891 0.72 1.066 1.494 2.082 2.48 2.914 0.348 0.292 0.625 0.514 0.891 0.677-0.802 0.09-2.14 0.11-3.054-0.614z m1-6.44a0.306 0.306 0 0 1 0.415-0.287 0.302 0.302 0 0 1 0.2 0.288 0.306 0.306 0 0 1-0.31 0.307 0.303 0.303 0 0 1-0.304-0.308z m3.11 1.596c-0.2 0.081-0.399 0.151-0.59 0.16a1.245 1.245 0 0 1-0.798-0.254c-0.274-0.23-0.47-0.358-0.552-0.758a1.73 1.73 0 0 1 0.016-0.588c0.07-0.327-0.008-0.537-0.239-0.727-0.187-0.156-0.426-0.199-0.688-0.199a0.559 0.559 0 0 1-0.254-0.078c-0.11-0.054-0.2-0.19-0.114-0.358 0.028-0.054 0.16-0.186 0.192-0.21 0.356-0.202 0.767-0.136 1.146 0.016 0.352 0.144 0.618 0.408 1.001 0.782 0.391 0.451 0.462 0.576 0.685 0.914 0.176 0.265 0.336 0.537 0.445 0.848 0.067 0.195-0.019 0.354-0.25 0.452z" /></svg>,
  },
  moonshot: {
    label: 'Moonshot',
    icon: <svg fill="#FFFFFF" fillRule="evenodd" height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><path d="M1.052 16.916l9.539 2.552a21.007 21.007 0 0 0 0.06 2.033l5.956 1.593a11.997 11.997 0 0 1-5.586 0.865l-0.18-0.016-0.044-0.004-0.084-0.009-0.094-0.01a11.605 11.605 0 0 1-0.157-0.02l-0.107-0.014-0.11-0.016a11.962 11.962 0 0 1-0.32-0.051l-0.042-0.008-0.075-0.013-0.107-0.02-0.07-0.015-0.093-0.019-0.075-0.016-0.095-0.02-0.097-0.023-0.094-0.022-0.068-0.017-0.088-0.022-0.09-0.024-0.095-0.025-0.082-0.023-0.109-0.03-0.062-0.02-0.084-0.025-0.093-0.028-0.105-0.034-0.058-0.019-0.08-0.026-0.09-0.031-0.066-0.024a6.293 6.293 0 0 1-0.044-0.015l-0.068-0.025-0.101-0.037-0.057-0.022-0.08-0.03-0.087-0.035-0.088-0.035-0.079-0.032-0.095-0.04-0.063-0.028-0.063-0.027a5.655 5.655 0 0 1-0.041-0.018l-0.066-0.03-0.103-0.047-0.052-0.024-0.096-0.046-0.062-0.03-0.084-0.04-0.086-0.044-0.093-0.047-0.052-0.027-0.103-0.055-0.057-0.03-0.058-0.032a6.49 6.49 0 0 1-0.046-0.026l-0.094-0.053-0.06-0.034-0.051-0.03-0.072-0.041-0.082-0.05-0.093-0.056-0.052-0.032-0.084-0.053-0.061-0.039-0.079-0.05-0.07-0.047-0.053-0.035a7.785 7.785 0 0 1-0.054-0.036l-0.044-0.03-0.044-0.03a6.066 6.066 0 0 1-0.04-0.028l-0.057-0.04-0.076-0.054-0.069-0.05-0.074-0.054-0.056-0.042-0.076-0.057-0.076-0.059-0.086-0.067-0.045-0.035-0.064-0.052-0.074-0.06-0.089-0.073-0.046-0.039-0.046-0.039a7.516 7.516 0 0 1-0.043-0.037l-0.045-0.04-0.061-0.053-0.07-0.062-0.068-0.06-0.062-0.058-0.067-0.062-0.053-0.05-0.088-0.084a13.28 13.28 0 0 1-0.099-0.097l-0.029-0.028-0.041-0.042-0.069-0.07-0.05-0.051-0.05-0.053a6.457 6.457 0 0 1-0.168-0.179l-0.08-0.088-0.062-0.07-0.071-0.08-0.042-0.049-0.053-0.062-0.058-0.068-0.046-0.056a7.175 7.175 0 0 1-0.027-0.033l-0.045-0.055-0.066-0.082-0.041-0.052-0.05-0.064-0.02-0.025a11.99 11.99 0 0 1-1.44-2.402z m-1.02-5.794l11.353 3.037a20.468 20.468 0 0 0-0.469 2.011l10.817 2.894a12.076 12.076 0 0 1-1.845 2.005l-19.231-5.146-0.016-0.046-0.035-0.104a11.965 11.965 0 0 1-0.05-0.153l-0.007-0.023a11.896 11.896 0 0 1-0.207-0.741l-0.03-0.126-0.018-0.08-0.021-0.097-0.018-0.081-0.018-0.09-0.017-0.084-0.018-0.094c-0.026-0.141-0.05-0.283-0.071-0.426l-0.017-0.118-0.011-0.083-0.013-0.102a12.01 12.01 0 0 1-0.019-0.161l-0.005-0.047a12.12 12.12 0 0 1-0.034-2.145z m1.593-5.15l11.948 3.196c-0.368 0.605-0.705 1.231-1.01 1.875l11.295 3.022c-0.142 0.82-0.368 1.612-0.668 2.365l-11.55-3.09-11.516-3.08 0.015-0.1 0.008-0.049 0.01-0.067 0.015-0.087 0.018-0.098c0.026-0.148 0.056-0.295 0.088-0.442l0.028-0.124 0.02-0.085 0.024-0.097c0.022-0.09 0.045-0.18 0.07-0.268l0.028-0.102 0.023-0.083 0.03-0.1 0.025-0.082 0.03-0.096 0.026-0.082 0.031-0.095a11.896 11.896 0 0 1 1.01-2.232z m4.442-4.4l11.285 3.018a20.77 20.77 0 0 0-1.688 1.721l7.823 2.093c0.267 0.852 0.442 1.744 0.513 2.665l-21.894-5.856 0.045-0.065 0.027-0.04 0.04-0.055 0.046-0.065 0.055-0.076 0.054-0.072 0.064-0.086 0.05-0.065 0.057-0.073 0.055-0.07 0.06-0.074 0.055-0.069 0.065-0.077 0.054-0.066 0.066-0.077 0.053-0.06 0.072-0.082 0.053-0.06 0.067-0.074 0.054-0.058 0.073-0.078 0.058-0.06 0.063-0.067 0.168-0.17 0.1-0.098 0.059-0.056 0.076-0.071a12.084 12.084 0 0 1 2.272-1.677z m5.95-1.572h0.097l0.082 0.001 0.069 0.001 0.054 0.002 0.068 0.002 0.046 0.001 0.076 0.003 0.047 0.002 0.06 0.003 0.054 0.002 0.087 0.005 0.105 0.007 0.144 0.011 0.088 0.007 0.044 0.004 0.077 0.008 0.082 0.008 0.047 0.005 0.102 0.012 0.05 0.006 0.108 0.014 0.081 0.01 0.042 0.006 0.065 0.01 0.207 0.032 0.07 0.012 0.065 0.011 0.14 0.026 0.092 0.018 0.11 0.022 0.046 0.01 0.075 0.016 0.041 0.01 0.062 0.013 0.042 0.01 0.065 0.015 0.049 0.012 0.071 0.017 0.096 0.024 0.112 0.03 0.113 0.03 0.113 0.032 0.05 0.015 0.07 0.02 0.078 0.024 0.073 0.023 0.05 0.016 0.05 0.016 0.076 0.025 0.099 0.033 0.102 0.036 0.048 0.017 0.064 0.023 0.093 0.034 0.11 0.041 0.116 0.045 0.1 0.04 0.047 0.02 0.06 0.024 0.041 0.018 0.063 0.026 0.04 0.018 0.057 0.025 0.11 0.048 0.1 0.046 0.074 0.035 0.075 0.036 0.06 0.028 0.092 0.046 0.091 0.045 0.102 0.052 0.053 0.028 0.049 0.026 0.046 0.024 0.06 0.033 0.041 0.022 0.052 0.029 0.088 0.05 0.106 0.06 0.087 0.051 0.057 0.034 0.053 0.032 0.096 0.059 0.088 0.055 0.098 0.062 0.036 0.024 0.064 0.041 0.084 0.056 0.04 0.027 0.062 0.042 0.062 0.043 0.023 0.017c0.054 0.037 0.108 0.075 0.161 0.114l0.083 0.06 0.065 0.048 0.056 0.043 0.086 0.065 0.082 0.064 0.04 0.03 0.05 0.041 0.086 0.069 0.079 0.065 0.085 0.071c0.712 0.6 1.353 1.283 1.909 2.031l-14.457-3.867 0.062-0.027 0.065-0.028 0.081-0.034 0.086-0.035c0.113-0.045 0.227-0.09 0.341-0.131l0.096-0.035 0.093-0.033 0.084-0.03 0.096-0.031c0.087-0.03 0.176-0.058 0.264-0.085l0.091-0.027 0.086-0.025 0.102-0.03 0.085-0.023 0.1-0.026 0.086-0.024 0.09-0.023 0.091-0.022 0.095-0.022 0.09-0.02 0.098-0.021 0.091-0.02 0.095-0.018 0.092-0.018 0.1-0.018 0.091-0.016 0.098-0.017 0.092-0.014 0.097-0.015 0.092-0.013 0.102-0.013 0.091-0.012 0.105-0.012 0.09-0.01 0.105-0.01c0.093-0.01 0.186-0.018 0.28-0.024l0.106-0.008 0.09-0.005 0.11-0.006 0.093-0.004 0.1-0.004 0.097-0.002 0.099-0.002 0.197-0.002z" /></svg>,
  },
  zhipu: {
    label: 'Zhipu',
    icon: <svg fill="#0066FF" fillRule="evenodd" height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><path d="M11.991 23.503a0.24 0.24 0 0 0-0.244 0.248 0.24 0.24 0 0 0 0.244 0.249 0.24 0.24 0 0 0 0.245-0.249 0.24 0.24 0 0 0-0.22-0.247l-0.025-0.001z m-2.32-18.138a1.697 1.697 0 0 1 1.099 2.132l-0.071 0.172-0.016 0.04-0.018 0.054c-0.07 0.16-0.104 0.32-0.104 0.498-0.035 0.71 0.47 1.279 1.186 1.314h0.366c1.309 0.053 2.338 1.173 2.286 2.523-0.052 1.332-1.152 2.38-2.478 2.327h-0.174c-0.715 0.018-1.274 0.64-1.239 1.368 0 0.124 0.018 0.23 0.053 0.337 0.209 0.373 0.54 0.658 0.96 0.8 0.75 0.23 1.517-0.125 1.9-0.782l0.018-0.035c0.402-0.64 1.17-0.96 1.92-0.711 0.854 0.284 1.378 1.226 1.099 2.167a1.661 1.661 0 0 1-2.077 1.102 1.711 1.711 0 0 1-0.907-0.711l-0.017-0.035c-0.2-0.323-0.463-0.58-0.851-0.711l-0.056-0.018a1.646 1.646 0 0 0-1.954 0.746 1.66 1.66 0 0 1-1.065 0.764 1.677 1.677 0 0 1-1.989-1.279c-0.209-0.906 0.332-1.83 1.257-2.043a1.51 1.51 0 0 1 0.296-0.035h0.018c0.68-0.071 1.151-0.622 1.116-1.333a1.307 1.307 0 0 0-0.227-0.693 2.515 2.515 0 0 1-0.366-1.403 2.39 2.39 0 0 1 0.366-1.208c0.14-0.195 0.21-0.444 0.227-0.693 0.018-0.71-0.506-1.261-1.186-1.332l-0.07-0.018a1.43 1.43 0 0 1-0.299-0.07l-0.05-0.019a1.7 1.7 0 0 1-1.047-2.114 1.68 1.68 0 0 1 2.094-1.101z m-5.575 10.11c0.26-0.264 0.639-0.367 0.994-0.27 0.355 0.096 0.633 0.379 0.728 0.74 0.095 0.362-0.007 0.748-0.267 1.013-0.402 0.41-1.053 0.41-1.455 0a1.062 1.062 0 0 1 0-1.482z m14.845-0.294c0.359-0.09 0.738 0.024 0.992 0.297 0.254 0.274 0.344 0.665 0.237 1.025-0.107 0.36-0.396 0.634-0.756 0.718-0.551 0.128-1.1-0.22-1.23-0.781a1.05 1.05 0 0 1 0.757-1.26z m-0.064-4.39c0.314 0.32 0.49 0.753 0.49 1.206 0 0.452-0.176 0.886-0.49 1.206-0.315 0.32-0.74 0.5-1.185 0.5-0.444 0-0.87-0.18-1.184-0.5a1.727 1.727 0 0 1 0-2.412 1.654 1.654 0 0 1 2.369 0z m-11.243 0.163c0.364 0.484 0.447 1.128 0.218 1.691a1.665 1.665 0 0 1-2.188 0.923c-0.855-0.36-1.26-1.358-0.907-2.228a1.68 1.68 0 0 1 1.33-1.038c0.593-0.08 1.183 0.169 1.547 0.652z m11.545-4.221c0.368 0 0.708 0.2 0.892 0.524 0.184 0.324 0.184 0.724 0 1.048a1.026 1.026 0 0 1-0.892 0.524c-0.568 0-1.03-0.47-1.03-1.048 0-0.579 0.462-1.048 1.03-1.048z m-14.358 0c0.368 0 0.707 0.2 0.891 0.524 0.184 0.324 0.184 0.724 0 1.048a1.026 1.026 0 0 1-0.891 0.524c-0.569 0-1.03-0.47-1.03-1.048 0-0.579 0.461-1.048 1.03-1.048z m10.031-1.475c0.925 0 1.675 0.764 1.675 1.706s-0.75 1.705-1.675 1.705-1.674-0.763-1.674-1.705c0-0.942 0.75-1.706 1.674-1.706z m-2.626-0.684c0.362-0.082 0.653-0.356 0.761-0.718a1.062 1.062 0 0 0-0.238-1.028 1.017 1.017 0 0 0-0.996-0.294c-0.547 0.14-0.881 0.7-0.752 1.257 0.13 0.558 0.675 0.907 1.225 0.783z m0 16.876c0.359-0.087 0.644-0.36 0.75-0.72a1.062 1.062 0 0 0-0.237-1.019 1.018 1.018 0 0 0-0.985-0.301 1.037 1.037 0 0 0-0.762 0.717c-0.108 0.361-0.017 0.754 0.239 1.028 0.245 0.263 0.606 0.377 0.953 0.305l0.043-0.01z m4.964-17.95a0.631 0.631 0 0 0 0.628-0.64c0-0.355-0.279-0.64-0.628-0.64a0.631 0.631 0 0 0-0.628 0.64c0 0.355 0.28 0.64 0.628 0.64z m-10.38 0a0.631 0.631 0 0 0 0.628-0.64c0-0.355-0.28-0.64-0.628-0.64a0.631 0.631 0 0 0-0.628 0.64c0 0.355 0.279 0.64 0.628 0.64z m-5.182 7.852a0.631 0.631 0 0 0-0.628 0.64c0 0.354 0.28 0.639 0.628 0.639a0.63 0.63 0 0 0 0.627-0.606l0.001-0.034a0.62 0.62 0 0 0-0.628-0.64z m5.182 9.13a0.631 0.631 0 0 0-0.628 0.64c0 0.355 0.279 0.64 0.628 0.64a0.631 0.631 0 0 0 0.628-0.64c0-0.355-0.28-0.64-0.628-0.64z m10.38 0.018a0.631 0.631 0 0 0-0.628 0.64c0 0.355 0.28 0.64 0.628 0.64a0.631 0.631 0 0 0 0.628-0.64c0-0.355-0.279-0.64-0.628-0.64z m5.182-9.148a0.631 0.631 0 0 0-0.628 0.64c0 0.354 0.279 0.639 0.628 0.639a0.631 0.631 0 0 0 0.628-0.64c0-0.355-0.28-0.64-0.628-0.64z m-0.384-4.992a0.24 0.24 0 0 0 0.244-0.249 0.24 0.24 0 0 0-0.244-0.249 0.24 0.24 0 0 0-0.244 0.249c0 0.142 0.122 0.249 0.244 0.249z m-9.997-5.863a0.24 0.24 0 0 0 0.245-0.248 0.24 0.24 0 0 0-0.246-0.249 0.24 0.24 0 0 0-0.244 0.249c0 0.133 0.108 0.236 0.223 0.247l0.021 0.001z m-9.98 5.863a0.24 0.24 0 0 0 0.245-0.249 0.24 0.24 0 0 0-0.244-0.249 0.24 0.24 0 0 0-0.244 0.249 0.24 0.24 0 0 0 0.244 0.249z m0 11.263a0.24 0.24 0 0 0-0.243 0.248 0.24 0.24 0 0 0 0.244 0.249 0.24 0.24 0 0 0 0.244-0.249 0.252 0.252 0 0 0-0.244-0.248z m19.995-0.018a0.24 0.24 0 0 0-0.245 0.248 0.24 0.24 0 0 0 0.245 0.25 0.24 0.24 0 0 0 0.244-0.25 0.252 0.252 0 0 0-0.244-0.248z" /></svg>,
  },
  minimax: {
    label: 'MiniMax',
    icon: <svg fill="#FFFFFF" fillRule="evenodd" height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><path d="M16.278 2c1.156 0 2.093.927 2.093 2.07v12.501a.74.74 0 00.744.709.74.74 0 00.743-.709V9.099a2.06 2.06 0 012.071-2.049A2.06 2.06 0 0124 9.1v6.561a.649.649 0 01-.652.645.649.649 0 01-.653-.645V9.1a.762.762 0 00-.766-.758.762.762 0 00-.766.758v7.472a2.037 2.037 0 01-2.048 2.026 2.037 2.037 0 01-2.048-2.026v-12.5a.785.785 0 00-.788-.753.785.785 0 00-.789.752l-.001 15.904A2.037 2.037 0 0113.441 22a2.037 2.037 0 01-2.048-2.026V18.04c0-.356.292-.645.652-.645.36 0 .652.289.652.645v1.934c0 .263.142.506.372.638.23.131.514.131.744 0a.734.734 0 00.372-.638V4.07c0-1.143.937-2.07 2.093-2.07zm-5.674 0c1.156 0 2.093.927 2.093 2.07v11.523a.648.648 0 01-.652.645.648.648 0 01-.652-.645V4.07a.785.785 0 00-.789-.78.785.785 0 00-.789.78v14.013a2.06 2.06 0 01-2.07 2.048 2.06 2.06 0 01-2.071-2.048V9.1a.762.762 0 00-.766-.758.762.762 0 00-.766.758v3.8a2.06 2.06 0 01-2.071 2.049A2.06 2.06 0 010 12.9v-1.378c0-.357.292-.646.652-.646.36 0 .653.29.653.646V12.9c0 .418.343.757.766.757s.766-.339.766-.757V9.099a2.06 2.06 0 012.07-2.048 2.06 2.06 0 012.071 2.048v8.984c0 .419.343.758.767.758.423 0 .766-.339.766-.758V4.07c0-1.143.937-2.07 2.093-2.07z" /></svg>,
  },
  qwen: {
    label: 'Qwen',
    icon: <svg fill="#623CEA" fillRule="evenodd" height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><path d="M12.604 1.34c0.393 0.69 0.784 1.382 1.174 2.075a0.18 0.18 0 0 0 0.157 0.091h5.552c0.174 0 0.322 0.11 0.446 0.327l1.454 2.57c0.19 0.337 0.24 0.478 0.024 0.837-0.26 0.43-0.513 0.864-0.76 1.3l-0.367 0.658c-0.106 0.196-0.223 0.28-0.04 0.512l2.652 4.637c0.172 0.301 0.111 0.494-0.043 0.77-0.437 0.785-0.882 1.564-1.335 2.34-0.159 0.272-0.352 0.375-0.68 0.37-0.777-0.016-1.552-0.01-2.327 0.016a0.099 0.099 0 0 0-0.081 0.05 575.097 575.097 0 0 1-2.705 4.74c-0.169 0.293-0.38 0.363-0.725 0.364-0.997 0.003-2.002 0.004-3.017 0.002a0.537 0.537 0 0 1-0.465-0.271l-1.335-2.323a0.09 0.09 0 0 0-0.083-0.049h-5.118c-0.285 0.03-0.553-0.001-0.805-0.092l-1.603-2.77a0.543 0.543 0 0 1-0.002-0.54l1.207-2.12a0.198 0.198 0 0 0 0-0.197 550.951 550.951 0 0 1-1.875-3.272l-0.79-1.395c-0.16-0.31-0.173-0.496 0.095-0.965 0.465-0.813 0.927-1.625 1.387-2.436 0.132-0.234 0.304-0.334 0.584-0.335a338.3 338.3 0 0 1 2.589-0.001 0.124 0.124 0 0 0 0.107-0.063l2.806-4.895a0.488 0.488 0 0 1 0.422-0.246c0.524-0.001 1.053 0 1.583-0.006l1.017-0.023c0.341-0.003 0.724 0.032 0.9 0.34z m-3.432 0.403a0.06 0.06 0 0 0-0.052 0.03l-2.866 5.015a0.157 0.157 0 0 1-0.135 0.078h-2.866c-0.056 0-0.07 0.025-0.041 0.074l5.81 10.156c0.025 0.042 0.013 0.062-0.034 0.063l-2.795 0.015a0.218 0.218 0 0 0-0.2 0.116l-1.32 2.31c-0.044 0.078-0.021 0.118 0.068 0.118l5.716 0.008c0.046 0 0.08 0.02 0.104 0.061l1.403 2.454c0.046 0.081 0.092 0.082 0.139 0l5.006-8.76 0.783-1.382a0.055 0.055 0 0 1 0.096 0l1.424 2.53a0.122 0.122 0 0 0 0.107 0.062l2.763-0.02a0.04 0.04 0 0 0 0.035-0.02 0.041 0.041 0 0 0 0-0.04l-2.9-5.086a0.108 0.108 0 0 1 0-0.113l0.293-0.507 1.12-1.977c0.024-0.041 0.012-0.062-0.035-0.062h-11.595c-0.059 0-0.073-0.026-0.043-0.077l1.434-2.505a0.107 0.107 0 0 0 0-0.114l-1.366-2.396a0.06 0.06 0 0 0-0.053-0.031z m6.29 8.02c0.046 0 0.058 0.02 0.034 0.06l-0.832 1.465-2.613 4.585a0.056 0.056 0 0 1-0.05 0.029 0.058 0.058 0 0 1-0.05-0.029l-3.453-6.032c-0.02-0.034-0.01-0.052 0.028-0.054l0.216-0.012 6.722-0.012z" /></svg>,
  },
  openrouter: {
    label: 'OpenRouter',
    icon: <svg fill="#6467F2" fillRule="evenodd" height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><path d="M16.804 1.957l7.22 4.105v.087L16.73 10.21l.017-2.117-.821-.03c-1.059-.028-1.611.002-2.268.11-1.064.175-2.038.577-3.147 1.352L8.345 11.03c-.284.195-.495.336-.68.455l-.515.322-.397.234.385.23.53.338c.476.314 1.17.796 2.701 1.866 1.11.775 2.083 1.177 3.147 1.352l.3.045c.694.091 1.375.094 2.825.033l.022-2.159 7.22 4.105v.087L16.589 22l.014-1.862-.635.022c-1.386.042-2.137.002-3.138-.162-1.694-.28-3.26-.926-4.881-2.059l-2.158-1.5a21.997 21.997 0 00-.755-.498l-.467-.28a55.927 55.927 0 00-.76-.43C2.908 14.73.563 14.116 0 14.116V9.888l.14.004c.564-.007 2.91-.622 3.809-1.124l1.016-.58.438-.274c.428-.28 1.072-.726 2.686-1.853 1.621-1.133 3.186-1.78 4.881-2.059 1.152-.19 1.974-.213 3.814-.138l.02-1.907z" /></svg>,
  },
  ollama: {
    label: 'Ollama',
    icon: <svg fill="#FFFFFF" fillRule="evenodd" height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><path d="M7.905 1.09c.216.085.411.225.588.41.295.306.544.744.734 1.263.191.522.315 1.1.362 1.68a5.054 5.054 0 012.049-.636l.051-.004c.87-.07 1.73.087 2.48.474.101.053.2.11.297.17.05-.569.172-1.134.36-1.644.19-.52.439-.957.733-1.264a1.67 1.67 0 01.589-.41c.257-.1.53-.118.796-.042.401.114.745.368 1.016.737.248.337.434.769.561 1.287.23.934.27 2.163.115 3.645l.053.04.026.019c.757.576 1.284 1.397 1.563 2.35.435 1.487.216 3.155-.534 4.088l-.018.021.002.003c.417.762.67 1.567.724 2.4l.002.03c.064 1.065-.2 2.137-.814 3.19l-.007.01.01.024c.472 1.157.62 2.322.438 3.486l-.006.039a.651.651 0 01-.747.536.648.648 0 01-.54-.742c.167-1.033.01-2.069-.48-3.123a.643.643 0 01.04-.617l.004-.006c.604-.924.854-1.83.8-2.72-.046-.779-.325-1.544-.8-2.273a.644.644 0 01.18-.886l.009-.006c.243-.159.467-.565.58-1.12a4.229 4.229 0 00-.095-1.974c-.205-.7-.58-1.284-1.105-1.683-.595-.454-1.383-.673-2.38-.61a.653.653 0 01-.632-.371c-.314-.665-.772-1.141-1.343-1.436a3.288 3.288 0 00-1.772-.332c-1.245.099-2.343.801-2.67 1.686a.652.652 0 01-.61.425c-1.067.002-1.893.252-2.497.703-.522.39-.878.935-1.066 1.588a4.07 4.07 0 00-.068 1.886c.112.558.331 1.02.582 1.269l.008.007c.212.207.257.53.109.785-.36.622-.629 1.549-.673 2.44-.05 1.018.186 1.902.719 2.536l.016.019a.643.643 0 01.095.69c-.576 1.236-.753 2.252-.562 3.052a.652.652 0 01-1.269.298c-.243-1.018-.078-2.184.473-3.498l.014-.035-.008-.012a4.339 4.339 0 01-.598-1.309l-.005-.019a5.764 5.764 0 01-.177-1.785c.044-.91.278-1.842.622-2.59l.012-.026-.002-.002c-.293-.418-.51-.953-.63-1.545l-.005-.024a5.352 5.352 0 01.093-2.49c.262-.915.777-1.701 1.536-2.269.06-.045.123-.09.186-.132-.159-1.493-.119-2.73.112-3.67.127-.518.314-.95.562-1.287.27-.368.614-.622 1.015-.737.266-.076.54-.059.797.042z" /></svg>,
  },
  custom: {
    label: 'Custom',
    icon: <svg stroke="#FFFFFF" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" height="16" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><path d="M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z" /></svg>,
  },
};

const providerSwitchableDefaultBaseUrls: Partial<Record<ProviderType, { anthropic: string; openai: string }>> = {
  deepseek: { anthropic: 'https://api.deepseek.com/anthropic', openai: 'https://api.deepseek.com' },
  moonshot: { anthropic: 'https://api.moonshot.cn/anthropic', openai: 'https://api.moonshot.cn/v1' },
  zhipu: { anthropic: 'https://open.bigmodel.cn/api/anthropic', openai: 'https://open.bigmodel.cn/api/paas/v4/chat/completions' },
  minimax: { anthropic: 'https://api.minimaxi.com/anthropic', openai: 'https://api.minimaxi.com/v1' },
  qwen: { anthropic: 'https://dashscope.aliyuncs.com/apps/anthropic', openai: 'https://dashscope.aliyuncs.com/compatible-mode/v1' },
  openrouter: { anthropic: 'https://openrouter.ai/api', openai: 'https://openrouter.ai/api/v1' },
  ollama: { anthropic: 'http://localhost:11434', openai: 'http://localhost:11434/v1' },
  custom: { anthropic: '', openai: '' },
};

const providerRequiresApiKey = (provider: string) => provider !== 'ollama';
const normalizeBaseUrl = (baseUrl: string): string => baseUrl.trim().replace(/\/+$/, '').toLowerCase();

const getFixedApiFormatForProvider = (provider: string): 'anthropic' | 'openai' | null => {
  if (provider === 'openai' || provider === 'gemini') return 'openai';
  if (provider === 'anthropic') return 'anthropic';
  return null;
};

const getEffectiveApiFormat = (provider: string, value: unknown): 'anthropic' | 'openai' =>
  getFixedApiFormatForProvider(provider) ?? (value === 'openai' ? 'openai' : 'anthropic');

const shouldShowApiFormatSelector = (provider: string): boolean =>
  getFixedApiFormatForProvider(provider) === null;

const shouldAutoSwitchProviderBaseUrl = (provider: ProviderType, currentBaseUrl: string): boolean => {
  const defaults = providerSwitchableDefaultBaseUrls[provider];
  if (!defaults) return false;
  const normalizedCurrent = normalizeBaseUrl(currentBaseUrl);
  return normalizedCurrent === normalizeBaseUrl(defaults.anthropic) || normalizedCurrent === normalizeBaseUrl(defaults.openai);
};

const buildOpenAICompatibleChatCompletionsUrl = (baseUrl: string, provider: string): string => {
  const normalized = baseUrl.trim().replace(/\/+$/, '');
  if (!normalized) return '/v1/chat/completions';
  if (normalized.endsWith('/chat/completions')) return normalized;
  const isGeminiLike = provider === 'gemini' || normalized.includes('generativelanguage.googleapis.com');
  if (isGeminiLike) {
    if (normalized.endsWith('/v1beta/openai') || normalized.endsWith('/v1/openai')) return `${normalized}/chat/completions`;
    if (normalized.endsWith('/v1beta') || normalized.endsWith('/v1')) {
      const betaBase = normalized.endsWith('/v1') ? `${normalized.slice(0, -3)}v1beta` : normalized;
      return `${betaBase}/openai/chat/completions`;
    }
    return `${normalized}/v1beta/openai/chat/completions`;
  }
  if (normalized.endsWith('/v1')) return `${normalized}/chat/completions`;
  return `${normalized}/v1/chat/completions`;
};

const buildOpenAIResponsesUrl = (baseUrl: string): string => {
  const normalized = baseUrl.trim().replace(/\/+$/, '');
  if (!normalized) return '/v1/responses';
  if (normalized.endsWith('/responses')) return normalized;
  if (normalized.endsWith('/v1')) return `${normalized}/responses`;
  return `${normalized}/v1/responses`;
};

const shouldUseOpenAIResponsesForProvider = (provider: string): boolean => (
  provider === 'openai'
);

const shouldUseMaxCompletionTokensForOpenAI = (provider: string, modelId?: string): boolean => {
  if (provider !== 'openai') return false;
  const normalizedModel = (modelId ?? '').toLowerCase();
  const resolvedModel = normalizedModel.includes('/')
    ? normalizedModel.slice(normalizedModel.lastIndexOf('/') + 1)
    : normalizedModel;
  return resolvedModel.startsWith('gpt-5')
    || resolvedModel.startsWith('o1')
    || resolvedModel.startsWith('o3')
    || resolvedModel.startsWith('o4');
};

const CONNECTIVITY_TEST_TOKEN_BUDGET = 64;

// Import/Export types
interface ProviderExportEntry {
  enabled: boolean;
  apiKey: PasswordEncryptedPayload;
  baseUrl: string;
  apiFormat?: 'anthropic' | 'openai';
  models?: Model[];
}

interface ProvidersExportPayload {
  type: typeof EXPORT_FORMAT_TYPE;
  version: 2;
  exportedAt: string;
  encryption: { algorithm: 'AES-GCM'; keySource: 'password'; keyDerivation: 'PBKDF2' };
  providers: Record<string, ProviderExportEntry>;
}

interface ProvidersImportEntry {
  enabled?: boolean;
  apiKey?: EncryptedPayload | PasswordEncryptedPayload | string;
  apiKeyEncrypted?: string;
  apiKeyIv?: string;
  baseUrl?: string;
  apiFormat?: 'anthropic' | 'openai' | 'native';
  models?: Model[];
}

interface ProvidersImportPayload {
  type?: string;
  version?: number;
  encryption?: { algorithm?: string; keySource?: string; keyDerivation?: string };
  providers?: Record<string, ProvidersImportEntry>;
}

export interface SettingsModelProps {
  providers: ProvidersConfig;
  onProvidersChange: (providers: ProvidersConfig) => void;
  activeProvider: string;
  onActiveProviderChange: (provider: string) => void;
  error?: string | null;
  onError?: (error: string | null) => void;
  onNotice?: (notice: string | null) => void;
  onSave: () => void | Promise<void>;
  onCancel: () => void;
  isSaving?: boolean;
}

const SettingsModel: React.FC<SettingsModelProps> = ({
  providers, onProvidersChange, activeProvider, onActiveProviderChange,
  onError, onNotice, onSave, onCancel, isSaving,
}) => {
  const [showApiKey, setShowApiKey] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  // Model CRUD modal state
  const [showModelModal, setShowModelModal] = useState(false);
  const [isModelModalExiting, setIsModelModalExiting] = useState(false);
  const [isEditingModel, setIsEditingModel] = useState(false);
  const [editingModelId, setEditingModelId] = useState<string | null>(null);
  const [newModelName, setNewModelName] = useState('');
  const [newModelId, setNewModelId] = useState('');
  const [newModelSupportsImage, setNewModelSupportsImage] = useState(false);
  const [modelFormError, setModelFormError] = useState<string | null>(null);

  const language = i18nService.getLanguage();
  const visibleProviderKeys = useMemo(() => getVisibleProviders(language), [language]);

  const currentProvider = providers[activeProvider];

  const updateProvider = (key: string, updates: Partial<ProviderConfig>) => {
    onProvidersChange({ ...providers, [key]: { ...providers[key], ...updates } });
  };

  const toggleProviderEnabled = (provider: string) => {
    const config = providers[provider];
    const isEnabling = !config.enabled;
    if (isEnabling && providerRequiresApiKey(provider) && !config.apiKey.trim()) {
      onError?.(i18nService.t('apiKeyRequired'));
      return;
    }
    updateProvider(provider, { enabled: !config.enabled });
  };

  const handleApiFormatChange = (provider: string, format: 'anthropic' | 'openai') => {
    const current = providers[provider];
    const updates: Partial<ProviderConfig> = { apiFormat: format };
    if (shouldAutoSwitchProviderBaseUrl(provider as ProviderType, current.baseUrl)) {
      const defaults = providerSwitchableDefaultBaseUrls[provider as ProviderType];
      if (defaults) updates.baseUrl = defaults[format];
    }
    updateProvider(provider, updates);
  };

  // Test connection
  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    const providerConfig = providers[activeProvider];
    if (providerRequiresApiKey(activeProvider) && !providerConfig.apiKey) {
      setTestResult({ success: false, message: i18nService.t('apiKeyRequired') });
      setIsTesting(false);
      return;
    }
    const firstModel = providerConfig.models?.[0];
    if (!firstModel) {
      setTestResult({ success: false, message: i18nService.t('noModelsConfigured') || 'No models configured' });
      setIsTesting(false);
      return;
    }
    try {
      let response: Awaited<ReturnType<typeof window.electron.api.fetch>>;
      const normalizedBaseUrl = providerConfig.baseUrl.replace(/\/+$/, '');
      const useAnthropicFormat = getEffectiveApiFormat(activeProvider, providerConfig.apiFormat) === 'anthropic';
      if (useAnthropicFormat) {
        const anthropicUrl = normalizedBaseUrl.endsWith('/v1')
          ? `${normalizedBaseUrl}/messages`
          : `${normalizedBaseUrl}/v1/messages`;
        response = await window.electron.api.fetch({
          url: anthropicUrl, method: 'POST',
          headers: { 'x-api-key': providerConfig.apiKey, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: firstModel.id, max_tokens: CONNECTIVITY_TEST_TOKEN_BUDGET, messages: [{ role: 'user', content: 'Hi' }] }),
        });
      } else {
        const useResponsesApi = shouldUseOpenAIResponsesForProvider(activeProvider);
        const openaiUrl = useResponsesApi
          ? buildOpenAIResponsesUrl(normalizedBaseUrl)
          : buildOpenAICompatibleChatCompletionsUrl(normalizedBaseUrl, activeProvider);
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (providerConfig.apiKey) headers.Authorization = `Bearer ${providerConfig.apiKey}`;
        const openAIRequestBody: Record<string, unknown> = useResponsesApi
          ? {
              model: firstModel.id,
              input: [{ role: 'user', content: [{ type: 'input_text', text: 'Hi' }] }],
              max_output_tokens: CONNECTIVITY_TEST_TOKEN_BUDGET,
            }
          : {
              model: firstModel.id,
              messages: [{ role: 'user', content: 'Hi' }],
            };
        if (!useResponsesApi && shouldUseMaxCompletionTokensForOpenAI(activeProvider, firstModel.id)) {
          openAIRequestBody.max_completion_tokens = CONNECTIVITY_TEST_TOKEN_BUDGET;
        } else if (!useResponsesApi) {
          openAIRequestBody.max_tokens = CONNECTIVITY_TEST_TOKEN_BUDGET;
        }
        response = await window.electron.api.fetch({
          url: openaiUrl, method: 'POST', headers,
          body: JSON.stringify(openAIRequestBody),
        });
      }
      if (response.ok) {
        setTestResult({ success: true, message: i18nService.t('connectionSuccess') });
      } else {
        const data = response.data || {};
        const errorMessage = data.error?.message || data.message || `${i18nService.t('connectionFailed')}: ${response.status}`;
        if (typeof errorMessage === 'string' && errorMessage.toLowerCase().includes('model output limit was reached')) {
          setTestResult({ success: true, message: i18nService.t('connectionSuccess') });
          return;
        }
        setTestResult({ success: false, message: errorMessage });
      }
    } catch (err) {
      setTestResult({ success: false, message: err instanceof Error ? err.message : i18nService.t('connectionFailed') });
    } finally {
      setIsTesting(false);
    }
  };

  // Export
  const handleExport = async () => {
    setIsExporting(true);
    onError?.(null);
    try {
      const entries = await Promise.all(
        Object.entries(providers).map(async ([key, config]) => {
          const apiKey = await encryptWithPassword(config.apiKey, EXPORT_PASSWORD);
          return [key, { enabled: config.enabled, apiKey, baseUrl: config.baseUrl, apiFormat: getEffectiveApiFormat(key, config.apiFormat), models: config.models }] as const;
        })
      );
      const payload: ProvidersExportPayload = {
        type: EXPORT_FORMAT_TYPE, version: 2, exportedAt: new Date().toISOString(),
        encryption: { algorithm: 'AES-GCM', keySource: 'password', keyDerivation: 'PBKDF2' },
        providers: Object.fromEntries(entries),
      };
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${APP_ID}-providers-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (err) {
      console.error('Failed to export providers:', err);
      onError?.(i18nService.t('exportProvidersFailed') || 'Export failed');
    } finally {
      setIsExporting(false);
    }
  };

  // Import
  const handleImportClick = () => importInputRef.current?.click();

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    onError?.(null);
    setIsImporting(true);
    try {
      const raw = await file.text();
      let payload: ProvidersImportPayload;
      try { payload = JSON.parse(raw); } catch { onError?.(i18nService.t('invalidProvidersFile') || 'Invalid file'); setIsImporting(false); return; }
      if (!payload || payload.type !== EXPORT_FORMAT_TYPE || !payload.providers) { onError?.(i18nService.t('invalidProvidersFile') || 'Invalid file'); setIsImporting(false); return; }

      const providerUpdates: Partial<ProvidersConfig> = {};
      let hadDecryptFailure = false;

      for (const providerKey of providerKeys) {
        const providerData = payload.providers[providerKey];
        if (!providerData) continue;
        let apiKey: string | undefined;
        if (typeof providerData.apiKey === 'string') {
          apiKey = providerData.apiKey;
        } else if (providerData.apiKey && typeof providerData.apiKey === 'object') {
          const apiKeyObj = providerData.apiKey as PasswordEncryptedPayload;
          if (apiKeyObj.salt) {
            try { apiKey = await decryptWithPassword(apiKeyObj, EXPORT_PASSWORD); } catch { hadDecryptFailure = true; }
          } else {
            try { apiKey = await decryptSecret(providerData.apiKey as EncryptedPayload); } catch { hadDecryptFailure = true; }
          }
        } else if (typeof providerData.apiKeyEncrypted === 'string' && typeof providerData.apiKeyIv === 'string') {
          try { apiKey = await decryptSecret({ encrypted: providerData.apiKeyEncrypted, iv: providerData.apiKeyIv }); } catch { hadDecryptFailure = true; }
        }
        providerUpdates[providerKey] = {
          enabled: typeof providerData.enabled === 'boolean' ? providerData.enabled : providers[providerKey]?.enabled ?? false,
          apiKey: apiKey ?? providers[providerKey]?.apiKey ?? '',
          baseUrl: typeof providerData.baseUrl === 'string' ? providerData.baseUrl : providers[providerKey]?.baseUrl ?? '',
          apiFormat: getEffectiveApiFormat(providerKey, providerData.apiFormat ?? providers[providerKey]?.apiFormat),
          models: providerData.models?.map(m => ({ ...m, supportsImage: m.supportsImage ?? false })) ?? providers[providerKey]?.models,
        };
      }
      if (Object.keys(providerUpdates).length === 0) { onError?.(i18nService.t('invalidProvidersFile') || 'Invalid file'); setIsImporting(false); return; }
      onProvidersChange({ ...providers, ...providerUpdates as ProvidersConfig });
      setTestResult(null);
      if (hadDecryptFailure) onNotice?.(i18nService.t('decryptProvidersPartial') || 'Some keys could not be decrypted');
    } catch (err) {
      console.error('Failed to import providers:', err);
      onError?.(i18nService.t('importProvidersFailed') || 'Import failed');
    } finally {
      setIsImporting(false);
    }
  };

  const closeModelModal = () => {
    if (isModelModalExiting) return;
    setIsModelModalExiting(true);
  };

  // Model CRUD
  const handleAddModel = () => {
    setIsEditingModel(false);
    setEditingModelId(null);
    setNewModelName('');
    setNewModelId('');
    setNewModelSupportsImage(false);
    setModelFormError(null);
    setIsModelModalExiting(false);
    setShowModelModal(true);
  };

  const handleEditModel = (model: Model) => {
    setIsEditingModel(true);
    setEditingModelId(model.id);
    setNewModelName(model.name);
    setNewModelId(model.id);
    setNewModelSupportsImage(!!model.supportsImage);
    setModelFormError(null);
    setIsModelModalExiting(false);
    setShowModelModal(true);
  };

  const handleDeleteModel = (modelId: string) => {
    if (!currentProvider) return;
    const models = (currentProvider.models || []).filter(m => m.id !== modelId);
    updateProvider(activeProvider, { models });
  };

  const handleSaveModel = () => {
    const name = newModelName.trim();
    const id = newModelId.trim();
    if (!name || !id) { setModelFormError(i18nService.t('modelNameAndIdRequired') || 'Name and ID required'); return; }
    const currentModels = currentProvider?.models ?? [];
    const duplicate = currentModels.find(m => m.id === id && (!isEditingModel || m.id !== editingModelId));
    if (duplicate) { setModelFormError(i18nService.t('modelIdExists') || 'Model ID already exists'); return; }
    const newModel = { id, name, supportsImage: newModelSupportsImage };
    const updatedModels = isEditingModel && editingModelId
      ? currentModels.map(m => m.id === editingModelId ? newModel : m)
      : [...currentModels, newModel];
    updateProvider(activeProvider, { models: updatedModels });
    closeModelModal();
  };

  const handleModelDialogKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); closeModelModal(); }
    if (e.key === 'Enter') { e.preventDefault(); handleSaveModel(); }
  };

  const canToggleProvider = (key: string) => {
    const config = providers[key];
    return config.enabled || !providerRequiresApiKey(key) || !!config.apiKey.trim();
  };

  return (
    <div className="flex h-full">
      {/* Left: Provider List */}
      <div className="w-[220px] shrink-0 flex flex-col overflow-y-auto border-r border-border bg-sidebar px-3 py-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold text-content">
            {i18nService.t('modelProviders')}
          </h3>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleImportClick}
              disabled={isImporting || isExporting}
              className="px-2 py-0.5 text-[10px] font-medium rounded-md border border-border text-content-secondary hover:bg-surface-hover disabled:opacity-50 transition-colors"
            >
              {i18nService.t('import') || 'Import'}
            </button>
            <button
              type="button"
              onClick={handleExport}
              disabled={isImporting || isExporting}
              className="px-2 py-0.5 text-[10px] font-medium rounded-md border border-border text-content-secondary hover:bg-surface-hover disabled:opacity-50 transition-colors"
            >
              {i18nService.t('export') || 'Export'}
            </button>
          </div>
        </div>

        <input ref={importInputRef} type="file" accept="application/json" className="hidden" onChange={handleImportFile} />

        <div className="border-t border-[#2A2C40] -mx-3 my-1" />

        <div className="space-y-1">
          {visibleProviderKeys.map((key) => {
            const config = providers[key];
            if (!config) return null;
            const meta = providerMeta[key as ProviderType];
            if (!meta) return null;
            const isActive = activeProvider === key;
            const canToggle = canToggleProvider(key);
            return (
              <div
                key={key}
                onClick={() => { onActiveProviderChange(key); setTestResult(null); }}
                className={`flex items-center h-9 px-2 rounded-lg cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-accent-bg border border-accent-border text-accent'
                    : 'hover:bg-surface-hover text-content'
                }`}
              >
                <div className="flex flex-1 items-center gap-2 min-w-0">
                  <span className="shrink-0 w-[18px] h-[18px] flex items-center justify-center">{meta.icon}</span>
                  <span className={`text-[12px] truncate ${isActive ? 'text-accent font-medium' : 'text-content-secondary'}`}>
                    {meta.label}
                  </span>
                </div>
                <div
                  title={!canToggle ? (i18nService.t('configureApiKey') || 'Configure API Key first') : undefined}
                  className={`relative w-7 h-4 rounded-full flex items-center transition-colors shrink-0 ${
                    config.enabled ? 'bg-accent' : 'bg-[#2A2C40]'
                  } ${canToggle ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}
                  onClick={(e) => { e.stopPropagation(); if (canToggle) toggleProviderEnabled(key); }}
                >
                  <div className={`w-3 h-3 rounded-full shadow-sm transform transition-transform ${
                    config.enabled ? 'translate-x-3.5 bg-white' : 'translate-x-0.5 bg-[#5C5E76]'
                  }`} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: Config Panel */}
      {currentProvider && (
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden pt-5 px-5 pb-4">
          {/* RP Header - left-aligned */}
          <div className="flex items-center gap-2 shrink-0 h-8">
            <span className="w-4 h-4 flex items-center justify-center">
              {providerMeta[activeProvider as ProviderType]?.icon}
            </span>
            <h3 className="text-[13px] font-semibold text-content">
              {providerMeta[activeProvider as ProviderType]?.label ?? activeProvider}
            </h3>
            <span className={`px-2 py-0.5 rounded-[5px] text-[10px] font-medium ${
              currentProvider.enabled
                ? 'bg-[rgba(22,163,74,0.13)] text-[#4ADE80]'
                : 'bg-[rgba(239,68,68,0.1)] text-[#ef4444]'
            }`}>
              {currentProvider.enabled ? (i18nService.t('enabled') || '已启用') : (i18nService.t('disabled') || '未启用')}
            </span>
          </div>

          {/* rpDivider */}
          <div className="border-t border-[#2A2E3E] my-3 shrink-0" />

          {/* 可滚动内容区 */}
          <div className="flex-1 overflow-y-auto space-y-4 min-h-0">

          {/* API Key */}
          {providerRequiresApiKey(activeProvider) && (
            <div>
              <label className="block text-[11px] font-medium text-content-secondary mb-1.5">API Key</label>
              <div className="relative">
                <input
                  type={showApiKey ? 'text' : 'password'}
                  value={currentProvider.apiKey}
                  onChange={(e) => updateProvider(activeProvider, { apiKey: e.target.value })}
                  className="w-full rounded-lg border border-border bg-surface-inset text-content text-xs px-3 py-2 pr-9 focus:outline-none focus:ring-2 focus:shadow-[0_0_0_3px_rgba(124,110,246,0.15)] focus:border-accent"
                  placeholder="sk-..."
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey(!showApiKey)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-content-tertiary hover:text-content-secondary"
                >
                  {showApiKey ? (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
                  ) : (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Base URL */}
          <div>
            <label className="block text-[11px] font-medium text-content-secondary mb-1.5">Base URL</label>
            <input
              type="text"
              value={currentProvider.baseUrl}
              onChange={(e) => updateProvider(activeProvider, { baseUrl: e.target.value })}
              className="w-full rounded-lg border border-border bg-surface-inset text-content text-xs px-3 py-2 focus:outline-none focus:ring-2 focus:shadow-[0_0_0_3px_rgba(124,110,246,0.15)] focus:border-accent"
              placeholder={i18nService.t('baseUrlPlaceholder') || 'https://api.example.com'}
            />
          </div>

          {/* API Format */}
          {shouldShowApiFormatSelector(activeProvider) && (
            <div>
              <label className="block text-[11px] font-medium text-content-secondary mb-1.5">
                {i18nService.t('apiFormat') || 'API Format'}
              </label>
              <div className="flex items-center gap-4">
                {(['anthropic', 'openai'] as const).map((fmt) => (
                  <label key={fmt} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name={`${activeProvider}-apiFormat`}
                      value={fmt}
                      checked={getEffectiveApiFormat(activeProvider, currentProvider.apiFormat) === fmt}
                      onChange={() => handleApiFormatChange(activeProvider, fmt)}
                      className="h-3.5 w-3.5 accent-[var(--t-accent)]"
                    />
                    <span className="text-xs text-content">
                      {fmt === 'anthropic' ? (i18nService.t('apiFormatNative') || 'Anthropic') : (i18nService.t('apiFormatOpenAI') || 'OpenAI')}
                    </span>
                  </label>
                ))}
              </div>
              <p className="mt-1 text-[11px] text-content-tertiary">
                {i18nService.t('apiFormatHint') || 'Select the API protocol format'}
              </p>
            </div>
          )}

          {/* Test Connection */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={isTesting || (providerRequiresApiKey(activeProvider) && !currentProvider.apiKey)}
              className="inline-flex items-center gap-1.5 px-4 h-[34px] text-[13px] rounded-[8px] border border-[#2A2C40] bg-[#1C1E2C] text-[#8E90A6] hover:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity active:scale-[0.98]"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#8E90A6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
              </svg>
              {isTesting ? (i18nService.t('testing') || 'Testing...') : (i18nService.t('testConnection') || 'Test Connection')}
            </button>
            {testResult && (
              testResult.success ? (
                <div className="inline-flex items-center gap-1.5 px-3 h-[34px] rounded-[8px] border border-[#16A34A30] bg-[#16A34A14] text-xs text-[#4ADE80]">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#4ADE80" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
                  </svg>
                  <span className="truncate max-w-[200px]">{testResult.message}</span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 px-3 h-[34px] rounded-[8px] border border-[#EF444430] bg-[#EF444414] text-xs text-[#ef4444]">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
                  </svg>
                  <span className="truncate max-w-[200px]">{testResult.message}</span>
                </div>
              )
            )}
          </div>

          {/* Models */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-medium text-content-secondary">
                {i18nService.t('availableModels') || 'Models'}
              </h3>
              <button type="button" onClick={handleAddModel} className="text-xs text-accent hover:text-accent-light transition-colors">
                + {i18nService.t('addModel') || 'Add Model'}
              </button>
            </div>
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {(currentProvider.models || []).map((model) => (
                <div key={model.id} className="flex items-center justify-between px-3 py-2 rounded-lg bg-surface-inset text-xs group hover:border-accent border border-transparent transition-colors">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#22c55e] shrink-0" />
                    <span className="text-content font-medium truncate">{model.name}</span>
                    <span className="text-content-tertiary text-[10px] px-1.5 py-0.5 bg-surface-hover rounded-md shrink-0">{model.id}</span>
                    {model.supportsImage && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-accent-bg text-accent shrink-0">
                        {i18nService.t('imageInput') || 'Image'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    <button type="button" onClick={() => handleEditModel(model)} className="p-0.5 text-content-tertiary hover:text-accent">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                    </button>
                    <button type="button" onClick={() => handleDeleteModel(model.id)} className="p-0.5 text-content-tertiary hover:text-[#ef4444]">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /></svg>
                    </button>
                  </div>
                </div>
              ))}
              {(!currentProvider.models || currentProvider.models.length === 0) && (
                <div className="text-xs text-content-tertiary text-center py-4">
                  {i18nService.t('noModels') || 'No models configured'}
                </div>
              )}
            </div>
          </div>

          </div>

          {/* 底部按钮区 */}
          <div className="shrink-0 mt-4">
            <div className="border-t border-[#2A2C40]" />
            <div className="flex items-center justify-end gap-3 pt-4">
              <button
                type="button"
                onClick={onCancel}
                className="w-20 h-[34px] rounded-lg border border-[#2A2C40] bg-[#1C1E2C] text-[13px] text-content-secondary hover:opacity-80 transition-opacity active:scale-[0.98]"
              >
                {i18nService.t('cancel') || '取消'}
              </button>
              <button
                type="button"
                onClick={() => void onSave()}
                disabled={isSaving}
                className="w-20 h-[34px] rounded-lg border border-[#7C6EF640] bg-[#7C6EF618] text-[13px] text-accent font-medium disabled:opacity-50 hover:opacity-90 transition-opacity active:scale-[0.98]"
              >
                {isSaving ? (i18nService.t('saving') || '保存中') : (i18nService.t('save') || '保存')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Model CRUD Modal */}
      {showModelModal && (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center bg-black/35 px-4"
          onClick={closeModelModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={handleModelDialogKeyDown}
            className={`w-full max-w-md rounded-2xl bg-base border border-border shadow-modal p-5 ${isModelModalExiting ? 'animate-modal-out' : 'animate-modal-in'}`}
            onAnimationEnd={() => {
              if (isModelModalExiting) { setShowModelModal(false); setIsModelModalExiting(false); }
            }}
          >
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-semibold text-content">
                {isEditingModel ? (i18nService.t('editModel') || 'Edit Model') : (i18nService.t('addNewModel') || 'Add Model')}
              </h4>
              <button type="button" onClick={closeModelModal} className="p-1 text-content-secondary hover:text-content hover:bg-surface-hover rounded-md">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>

            {modelFormError && (
              <p className="mb-3 text-xs text-[#ef4444]">{modelFormError}</p>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-content-secondary mb-1">
                  {i18nService.t('modelName') || 'Model Name'}
                </label>
                <input
                  autoFocus
                  type="text"
                  value={newModelName}
                  onChange={(e) => { setNewModelName(e.target.value); setModelFormError(null); }}
                  className="w-full rounded-lg border border-border bg-surface-inset text-content text-xs px-3 py-2 focus:outline-none focus:ring-2 focus:shadow-[0_0_0_3px_rgba(124,110,246,0.15)] focus:border-accent"
                  placeholder="GPT-4"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-content-secondary mb-1">
                  {i18nService.t('modelId') || 'Model ID'}
                </label>
                <input
                  type="text"
                  value={newModelId}
                  onChange={(e) => { setNewModelId(e.target.value); setModelFormError(null); }}
                  className="w-full rounded-lg border border-border bg-surface-inset text-content text-xs px-3 py-2 focus:outline-none focus:ring-2 focus:shadow-[0_0_0_3px_rgba(124,110,246,0.15)] focus:border-accent"
                  placeholder="gpt-4"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newModelSupportsImage}
                  onChange={(e) => setNewModelSupportsImage(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--t-accent)] rounded"
                />
                <span className="text-xs text-content-secondary">
                  {i18nService.t('supportsImageInput') || 'Supports image input'}
                </span>
              </label>
            </div>

            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={closeModelModal}
                className="px-3 py-1.5 text-xs text-content font-medium rounded-lg border border-border hover:bg-surface-hover transition-colors"
              >
                {i18nService.t('cancel') || 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleSaveModel}
                className="px-3 py-1.5 text-xs text-white font-medium bg-accent hover:bg-accent-hover rounded-lg transition-colors active:scale-[0.98]"
              >
                {i18nService.t('save') || 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SettingsModel;
