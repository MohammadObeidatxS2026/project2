document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const topNav = document.getElementById('top-nav');
  const dashboardWelcome = document.getElementById('dashboard-welcome');
  const dashboardUser = document.getElementById('dashboard-user');
  const dashboardLocations = document.getElementById('dashboard-locations');
  const profileActions = document.getElementById('profile-actions');

  const locations = [
    { name: 'Paris', country: 'France', description: 'Romantic streets, cafés, and iconic landmarks.' },
    { name: 'Dubai', country: 'UAE', description: 'Luxury experiences, desert adventures, and skyline views.' },
    { name: 'Tokyo', country: 'Japan', description: 'Modern culture, food, and unforgettable nightlife.' },
    { name: 'Amman', country: 'Jordan', description: 'Historic charm, local cuisine, and welcoming hospitality.' }
  ];

  const saveUser = (user) => {
    localStorage.setItem('authUser', JSON.stringify(user));
  };

  const clearUser = () => {
    localStorage.removeItem('authUser');
  };

  const loadUser = () => {
    const stored = localStorage.getItem('authUser');
    return stored ? JSON.parse(stored) : null;
  };

  const getFavorites = () => {
    const stored = localStorage.getItem('favoriteLocations');
    return stored ? JSON.parse(stored) : [];
  };

  const saveFavorites = (favorites) => {
    localStorage.setItem('favoriteLocations', JSON.stringify(favorites));
  };

  const renderNav = () => {
    if (!topNav) {
      return;
    }

    const user = loadUser();
    if (user) {
      topNav.innerHTML = `
        <a href="/dashboard">Dashboard</a>
        <a class="favorites-link" href="/favorites">Favorites</a>
        <div class="account-menu">
          <button class="account-pill" type="button">${user.name}</button>
          <div class="account-dropdown">
            <button class="logout-link" id="nav-logout" type="button">Logout</button>
          </div>
        </div>
      `;

      const accountBtn = topNav.querySelector('.account-pill');
      const dropdown = topNav.querySelector('.account-dropdown');
      if (accountBtn && dropdown) {
        accountBtn.addEventListener('click', () => {
          dropdown.classList.toggle('show');
        });
      }

      const navLogoutBtn = topNav.querySelector('#nav-logout');
      if (navLogoutBtn) {
        navLogoutBtn.addEventListener('click', () => {
          clearUser();
          window.location.href = '/login';
        });
      }
    } else {
      topNav.innerHTML = `
        <a href="/">Home</a>
        <a href="/login">Login</a>
        <a href="/register">Register</a>
        <a href="/dashboard">Dashboard</a>
      `;
    }
  };

  const renderLocations = () => {
    if (!dashboardLocations) {
      return;
    }

    const favorites = getFavorites();
    dashboardLocations.innerHTML = locations.map((location) => {
      const isFavorite = favorites.includes(location.name);
      return `
        <article class="location-card">
          <h3>${location.name}</h3>
          <p>${location.description}</p>
          <span>${location.country}</span>
          <button class="fav-btn ${isFavorite ? 'active' : ''}" data-name="${location.name}" type="button">
            ${isFavorite ? '★ Favorited' : '☆ Add Favorite'}
          </button>
        </article>
      `;
    }).join('');

    dashboardLocations.querySelectorAll('.fav-btn').forEach((button) => {
      button.addEventListener('click', () => {
        const name = button.getAttribute('data-name');
        const currentFavorites = getFavorites();
        const nextFavorites = currentFavorites.includes(name)
          ? currentFavorites.filter((item) => item !== name)
          : [...currentFavorites, name];
        saveFavorites(nextFavorites);
        renderLocations();
      });
    });
  };

  if (loginForm) {
    loginForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const email = document.getElementById('login-email').value;
      const password = document.getElementById('login-password').value;
      const message = document.getElementById('login-message');

      const response = await fetch('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const result = await response.json();
      if (!response.ok) {
        message.textContent = result.error || 'Login failed.';
        return;
      }

      saveUser(result.user);
      message.textContent = `Welcome ${result.user.name}!`;
      window.location.href = '/dashboard';
    });
  }

  if (registerForm) {
    registerForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const name = document.getElementById('register-name').value;
      const email = document.getElementById('register-email').value;
      const password = document.getElementById('register-password').value;
      const message = document.getElementById('register-message');

      const response = await fetch('/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password })
      });

      const result = await response.json();
      if (!response.ok) {
        message.textContent = result.error || 'Registration failed.';
        return;
      }

      saveUser(result.user);
      message.textContent = `Account created for ${result.user.name}.`;
      window.location.href = '/dashboard';
    });
  }

  const renderFavoritesPage = () => {
    const favoritesList = document.getElementById('favorites-list');
    if (!favoritesList) {
      return;
    }

    const favorites = getFavorites();
    const favoriteLocations = locations.filter((location) => favorites.includes(location.name));

    if (favoriteLocations.length === 0) {
      favoritesList.innerHTML = '<p>No favorite places yet.</p>';
      return;
    }

    favoritesList.innerHTML = favoriteLocations.map((location) => `
      <article class="location-card">
        <h3>${location.name}</h3>
        <p>${location.description}</p>
        <span>${location.country}</span>
      </article>
    `).join('');
  };

  renderNav();

  if (dashboardWelcome && dashboardUser) {
    const user = loadUser();
    if (user) {
      dashboardWelcome.textContent = `Welcome back, ${user.name}!`;
      const favorites = getFavorites();
      dashboardUser.innerHTML = `
        <strong>Profile details</strong><br>
        <span>Favorites: ${favorites.length > 0 ? favorites.join(', ') : 'No favorites yet'}</span>
      `;
    } else {
      dashboardWelcome.textContent = 'Please log in to view your dashboard.';
      dashboardUser.innerHTML = '<a href="/login">Go to login</a>';
    }
  }

  renderLocations();
  renderFavoritesPage();
});
