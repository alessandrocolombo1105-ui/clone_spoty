import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { EMAIL_PATTERN, USERNAME_PATTERN } from '../../../core/config';
import { PortalService } from '../../../core/ui/portal.service';
import { errorMessage } from '../../../core/utils/errors';
import { Icon } from '../../../shared/icon/icon';
import { AuthLayout } from '../auth-layout/auth-layout';

type FieldName = 'username' | 'email' | 'password' | 'confirmPassword';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value as string;
  const confirm = group.get('confirmPassword')?.value as string;
  return confirm && password !== confirm ? { mismatch: true } : null;
}

const STRENGTH_LABELS = ['', 'Debole', 'Discreta', 'Buona', 'Ottima'];

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, AuthLayout, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './register.html',
  styleUrl: '../auth-form.scss',
})
export class Register {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly portal = inject(PortalService);
  private readonly submitButton = viewChild<ElementRef<HTMLElement>>('submitButton');

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      username: [
        '',
        [Validators.required, Validators.minLength(3), Validators.maxLength(50), Validators.pattern(USERNAME_PATTERN)],
      ],
      email: ['', [Validators.required, Validators.maxLength(255), Validators.pattern(EMAIL_PATTERN)]],
      password: ['', [Validators.required, Validators.minLength(8), Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).+$/)]],
      confirmPassword: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );

  protected readonly submitting = signal(false);
  protected readonly submitted = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly showPassword = signal(false);

  private readonly password = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });

  protected readonly strength = computed(() => {
    const p = this.password();
    if (!p) return 0;
    let score = 0;
    if (p.length >= 8) score++;
    if (p.length >= 12) score++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) score++;
    if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) score++;
    return Math.max(1, Math.min(score, 4));
  });
  protected readonly strengthLabel = computed(() => STRENGTH_LABELS[this.strength()]);

  protected invalid(name: FieldName): boolean {
    const control = this.form.controls[name];
    const mismatch = name === 'confirmPassword' && this.form.hasError('mismatch');
    return (control.invalid || mismatch) && (control.touched || this.submitted());
  }

  protected usernameError(): string {
    const c = this.form.controls.username;
    if (c.hasError('required')) return 'Scegli un username';
    if (c.hasError('minlength')) return 'Almeno 3 caratteri';
    if (c.hasError('maxlength')) return 'Massimo 50 caratteri';
    return 'Solo lettere, numeri, punto e underscore';
  }

  protected passwordError(): string {
    const c = this.form.controls.password;
    if (c.hasError('required')) return 'Scegli una password';
    if (c.hasError('minlength')) return 'Almeno 8 caratteri';
    return 'Deve contenere almeno una lettera e un numero';
  }

  protected submit(): void {
    this.submitted.set(true);
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    const { username, email, password } = this.form.getRawValue();
    this.auth.register({ username, email, password }).subscribe({
      next: (session) =>
        void this.portal.play(
          {
            title: `Benvenuto, ${session.user.username}`,
            subtitle: 'stiamo accordando gli strumenti',
            origin: this.submitButton()?.nativeElement,
          },
          () => this.router.navigateByUrl('/'),
        ),
      error: (e: unknown) => {
        this.error.set(errorMessage(e, 'Registrazione non riuscita, riprova.'));
        this.submitting.set(false);
      },
    });
  }
}
