import { ChangeDetectionStrategy, Component, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { PortalService } from '../../../core/ui/portal.service';
import { errorMessage } from '../../../core/utils/errors';
import { Icon } from '../../../shared/icon/icon';
import { AuthLayout } from '../auth-layout/auth-layout';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, AuthLayout, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.html',
  styleUrl: '../auth-form.scss',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly portal = inject(PortalService);
  private readonly submitButton = viewChild<ElementRef<HTMLElement>>('submitButton');

  /** Pagina da cui si era stati rimandati al login (query param ?redirect=). */
  readonly redirect = input<string>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    // Il backend accetta sia l'email sia lo username nel campo "email".
    email: ['', Validators.required],
    password: ['', Validators.required],
  });

  protected readonly submitting = signal(false);
  protected readonly submitted = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly showPassword = signal(false);

  protected invalid(name: 'email' | 'password'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || this.submitted());
  }

  protected submit(): void {
    this.submitted.set(true);
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.auth.login(this.form.getRawValue()).subscribe({
      next: (session) => {
        const target = this.redirect();
        void this.portal.play(
          {
            title: `Ciao, ${session.user.username}`,
            subtitle: 'la tua musica ti stava aspettando',
            origin: this.submitButton()?.nativeElement,
          },
          () => this.router.navigateByUrl(target?.startsWith('/') ? target : '/'),
        );
      },
      error: (e: unknown) => {
        this.error.set(errorMessage(e, 'Accesso non riuscito, riprova.'));
        this.submitting.set(false);
      },
    });
  }
}
