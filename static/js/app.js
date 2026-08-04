document.addEventListener('DOMContentLoaded', async () => {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const loginPasswordInput = document.getElementById('login-password');
  const loginPasswordToggle = document.getElementById('login-password-toggle');
  const registerPasswordInput = document.getElementById('register-password');
  const registerPasswordToggle = document.getElementById('register-password-toggle');
  const topNav = document.getElementById('top-nav');
  const menuToggle = document.getElementById('menu-toggle');
  const dashboardWelcome = document.getElementById('dashboard-welcome');
  const dashboardUser = document.getElementById('dashboard-user');
  const dashboardLocations = document.getElementById('dashboard-locations');
  const medicalTourismLocations = document.getElementById('medical-tourism-locations');
  const religiousTourismLocations = document.getElementById('religious-tourism-locations');
  const favoritesList = document.getElementById('favorites-list');
  const placeSearchForm = document.getElementById('place-search-form');
  const placeSearchResults = document.getElementById('place-search-results');
  const searchMessage = document.getElementById('search-message');
  const activeFilters = document.getElementById('active-filters');
  const clearFiltersBtn = document.getElementById('clear-filters');

  // Local fallback list; dashboard will attempt to fetch from the server first
  const locations = [
    { id: 1, name: 'Café Luna', country: 'Jordan', description: 'A cozy brunch spot for pastries, coffee, and local treats.' },
    { id: 2, name: 'Sunset Rooftop', country: 'Jordan', description: 'Rooftop views and evening cocktails with skyline panoramas.' },
    { id: 3, name: 'Old Town Market', country: 'Jordan', description: 'Historic market lanes filled with handmade crafts and local flavor.' },
    { id: 4, name: 'Blue Harbor', country: 'Jordan', description: 'Seafood favorites with a relaxed marina atmosphere.' }
  ];

  const saveUser = (user) => {
    localStorage.setItem('authUser', JSON.stringify(user));
  };

  const saveToken = (token) => {
    if (token) {
      localStorage.setItem('authToken', token);
    }
  };

  const clearAuth = () => {
    localStorage.removeItem('authUser');
    localStorage.removeItem('authToken');
  };

  const loadUser = () => {
    const stored = localStorage.getItem('authUser');
    return stored ? JSON.parse(stored) : null;
  };

  const loadToken = () => localStorage.getItem('authToken');

  const getAuthHeaders = () => {
    const token = loadToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  const saveFavorites = (favorites) => {
    localStorage.setItem('favoriteLocations', JSON.stringify(favorites));
  };

  const getFavorites = async () => {
    const token = loadToken();
    if (token) {
      try {
        const response = await fetch('/profile/favorites', { headers: getAuthHeaders() });
        if (response.ok) {
          const payload = await response.json();
          return payload.map((item) => String(item.place_id));
        }
      } catch (error) {
        console.warn('Unable to sync favorites from the server.', error);
      }
    }

    const stored = localStorage.getItem('favoriteLocations');
    return stored ? JSON.parse(stored) : [];
  };

  const setFeedback = (element, text, type = 'error') => {
    if (!element) {
      return;
    }
    if (!text) {
      element.textContent = '';
      element.style.display = 'none';
      element.className = 'message';
      return;
    }
    element.style.display = '';
    element.textContent = text;
    element.className = `message${type === 'success' ? ' success' : ''}`;
  };

  const bindPasswordToggle = (toggleButton, passwordInput) => {
    if (!toggleButton || !passwordInput) {
      return;
    }

    toggleButton.addEventListener('click', () => {
      const isHidden = passwordInput.type === 'password';
      passwordInput.type = isHidden ? 'text' : 'password';
      toggleButton.textContent = isHidden ? 'Hide' : 'Show';
    });
  };

  bindPasswordToggle(loginPasswordToggle, loginPasswordInput);
  bindPasswordToggle(registerPasswordToggle, registerPasswordInput);

  // debug banner removed

  // No modal popup; we use inline hints only.

  const renderNav = async () => {
    if (!topNav) {
      return;
    }

    const user = loadUser();
    if (user) {
      topNav.innerHTML = `
        <a class="nav-link" href="/dashboard">Dashboard</a>
        <a class="nav-link favorites-link" href="/favorites">Favorites</a>
        <a class="nav-link" href="/profile-page">Profile</a>
        <div class="account-menu">
          <button class="account-pill" type="button">${user.name}</button>
          <div class="account-dropdown">
            <button class="logout-link" id="nav-logout" type="button">Logout</button>
          </div>
        </div>
      `;

      const accountBtn = topNav.querySelector('.account-pill');
      const dropdown = topNav.querySelector('.account-dropdown');
      const accountInfo = document.createElement('div');
      accountInfo.className = 'account-info';
      accountInfo.style.display = 'none';
      dropdown.insertBefore(accountInfo, dropdown.firstChild);

      if (accountBtn && dropdown) {
        const loadAccountDetails = async (openDropdown = false) => {
          const token = loadToken();
          if (!token) {
            // show guest view when not logged in
            accountInfo.innerHTML = `
              <div class="account-details">
                <strong>Guest</strong>
                <div class="muted">Not signed in</div>
                <div class="account-actions">
                  <a class="btn btn-primary" href="/login">Login</a>
                  <a class="btn btn-secondary" href="/register">Register</a>
                </div>
              </div>
            `;
            accountInfo.style.display = '';
            if (openDropdown) dropdown.classList.add('show');
            return;
          }

          try {
            const resp = await fetch('/profile', { headers: getAuthHeaders() });
            if (!resp.ok) throw new Error('Unable to load profile');
            const profile = await resp.json();
            const favoritesResp = await fetch('/profile/favorites', { headers: getAuthHeaders() });
            let favCount = 0;
            if (favoritesResp.ok) {
              const favs = await favoritesResp.json();
              favCount = favs.length;
            }
            accountInfo.innerHTML = `
              <div class="account-details">
                <strong>${profile.name}</strong>
                <div class="muted">${profile.email}</div>
                <div>Favorites: ${favCount}</div>
              </div>
            `;
            accountInfo.style.display = '';
            if (openDropdown) dropdown.classList.add('show');
          } catch (err) {
            accountInfo.innerHTML = '<div class="message">Unable to load profile.</div>';
            accountInfo.style.display = '';
            if (openDropdown) dropdown.classList.add('show');
          }
        };

        accountBtn.addEventListener('click', async () => {
          const isShown = dropdown.classList.toggle('show');
          if (isShown) {
            await loadAccountDetails(false);
          } else {
            accountInfo.style.display = 'none';
          }
        });

        // Auto-open and populate account details for logged-in users
        // (makes the profile appear 'pressed' by itself)
        await loadAccountDetails(true);
      }

      const navLogoutBtn = topNav.querySelector('#nav-logout');
      if (navLogoutBtn) {
        navLogoutBtn.addEventListener('click', () => {
          clearAuth();
          window.location.href = '/login';
        });
      }
    } else {
      topNav.innerHTML = `
        <a class="nav-link" href="/">Home</a>
        <a class="nav-link" href="/login">Login</a>
        <a class="nav-link" href="/register">Register</a>
        <a class="nav-link" href="/dashboard">Dashboard</a>
      `;
    }

    topNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        topNav.classList.remove('open');
      });
    });
  };

  const renderLocations = async () => {
    if (!dashboardLocations) {
      return;
    }
    // try server first
    let serverLocations = [];
    try {
      const resp = await fetch('/places/search');
      if (resp.ok) {
        serverLocations = await resp.json();
      }
    } catch (err) {
      // ignore and fall back to local `locations`
    }

    const source = serverLocations.length ? serverLocations : locations;
    const favorites = await getFavorites();

    const renderCards = (items) => items.map((location) => {
      const id = location.id ?? location.place_id ?? '';
      const isFavorite = favorites.includes(String(id));
      return `
        <article class="location-card">
          <h3>${location.name}</h3>
          <p>${location.description}</p>
          <span>${location.location || location.country || ''} • ${location.type} • ★ ${location.rating || 'N/A'}</span>
          <button class="fav-btn ${isFavorite ? 'active' : ''}" data-id="${String(id)}" type="button">
            ${isFavorite ? '★ Favorited' : '☆ Add Favorite'}
          </button>
        </article>
      `;
    }).join('');

    dashboardLocations.innerHTML = renderCards(source);

    const medicalPlaces = source.filter((location) => String(location.type).toLowerCase() === 'medical tourism');
    const religiousPlaces = source.filter((location) => String(location.type).toLowerCase() === 'religious tourism');

    if (medicalTourismLocations) {
      medicalTourismLocations.innerHTML = medicalPlaces.length ? renderCards(medicalPlaces) : '<div class="empty-state">No medical tourism places found.</div>';
    }
    if (religiousTourismLocations) {
      religiousTourismLocations.innerHTML = religiousPlaces.length ? renderCards(religiousPlaces) : '<div class="empty-state">No religious tourism places found.</div>';
    }

    const attachFavHandlers = (container) => {
      if (!container) return;
      container.querySelectorAll('.fav-btn').forEach((button) => {
        button.addEventListener('click', async () => {
          const placeId = button.getAttribute('data-id');
          await toggleFavorite(placeId);
        });
      });
    };

    attachFavHandlers(dashboardLocations);
    attachFavHandlers(medicalTourismLocations);
    attachFavHandlers(religiousTourismLocations);
  };

  const toggleFavorite = async (placeId) => {
    const token = loadToken();
    const favorites = await getFavorites();
    const favoriteIds = favorites.map((item) => String(item));
    const isActive = favoriteIds.includes(String(placeId));
    const nextFavorites = isActive
      ? favoriteIds.filter((item) => item !== String(placeId))
      : [...favoriteIds, String(placeId)];
    saveFavorites(nextFavorites);

    if (token) {
      try {
        await fetch(`/profile/favorites/${placeId}`, {
          method: 'POST',
          headers: getAuthHeaders()
        });
      } catch (error) {
        console.warn('Favorite update failed.', error);
      }
    }

    await renderLocations();
    await renderFavoritesPage();
  };

  if (loginForm) {
    loginForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const email = document.getElementById('login-email').value;
      const password = document.getElementById('login-password').value;
      const message = document.getElementById('login-message');

      try {
        setFeedback(message, 'Submitting...', 'success');
        const response = await fetch('/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password })
        });

        let result;
        try {
          result = await response.json();
        } catch (parseErr) {
          console.error('Failed to parse login response as JSON', parseErr);
          setFeedback(message, 'Server returned unexpected response.');
          return;
        }
        console.log('login response', response.status, result);
        if (!response.ok) {
          setFeedback(message, result.error || 'Login failed.');
          return;
        }

        saveUser(result.user);
        saveToken(result.token);
        setFeedback(message, `Welcome ${result.user.name}!`, 'success');
        // small delay so user sees the welcome message before redirect
        setTimeout(() => { window.location.href = '/dashboard'; }, 350);
      } catch (error) {
        setFeedback(message, error.message);
      }
    });
  }

  if (registerForm) {
    registerForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const name = document.getElementById('register-name').value;
      const email = document.getElementById('register-email').value;
      const password = document.getElementById('register-password').value;
      const message = document.getElementById('register-message');

      const namePattern = /^[A-Za-z ]+$/;
      const emailPattern = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]+$/;
      const upperPattern = /[A-Z]/;
      const lowerPattern = /[a-z]/;
      const digitPattern = /[0-9]/;
      const symbolPattern = /[^A-Za-z0-9]/;
      if (name !== name.trim()) {
        setFeedback(message, 'Name cannot contain leading or trailing spaces.');
        return;
      }
      if (!namePattern.test(name)) {
        setFeedback(message, 'Name must contain only letters and spaces.');
        return;
      }
      if (!emailPattern.test(email)) {
        setFeedback(message, 'Email is invalid. The domain suffix must contain only letters.');
        return;
      }
      if (password.length < 6 || password.length > 12) {
        setFeedback(message, 'Password must be between 6 and 12 characters.');
        return;
      }
      if (!upperPattern.test(password) || !lowerPattern.test(password) || !digitPattern.test(password) || !symbolPattern.test(password)) {
        setFeedback(message, 'Password must include uppercase letters, lowercase letters, numbers, and symbols.');
        return;
      }

      try {
        setFeedback(message, 'Submitting...', 'success');
        const response = await fetch('/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, password })
        });

        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || 'Registration failed.');
        }

        setFeedback(message, `Account created for ${result.user.name}. Please log in.`, 'success');
        setTimeout(() => { window.location.href = '/login'; }, 350);
      } catch (error) {
        setFeedback(message, error.message);
      }
    });
  }

  const renderFavoritesPage = async () => {
    if (!favoritesList) {
      return;
    }
    const token = loadToken();
    if (token) {
      try {
        const resp = await fetch('/profile/favorites', { headers: getAuthHeaders() });
        if (resp.ok) {
          const favPayload = await resp.json();
          if (!favPayload.length) {
            favoritesList.innerHTML = '<div class="empty-state">No favorite places yet. Add a few from the dashboard.</div>';
            return;
          }
          favoritesList.innerHTML = favPayload.map((f) => `
            <article class="location-card">
              <h3>${f.place_name}</h3>
              <p>${f.place_description}</p>
              <span>${f.place_location}</span>
            </article>
          `).join('');
          return;
        }
      } catch (err) {
        console.warn('Unable to load server favorites, falling back to local.', err);
      }
    }

    // Fallback to local favorites stored in localStorage
    const favorites = await getFavorites();
    const favoriteLocations = locations.filter((location) => favorites.includes(String(location.id)));

    if (favoriteLocations.length === 0) {
      favoritesList.innerHTML = '<div class="empty-state">No favorite places yet. Add a few from the dashboard.</div>';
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

  const renderActiveFilters = (values) => {
    if (!activeFilters) {
      return;
    }

    const chips = [];
    if (values.query) chips.push(`Keyword: ${values.query}`);
    if (values.type) chips.push(`Type: ${values.type}`);
    if (values.location) chips.push(`Location: ${values.location}`);
    if (values.rating) chips.push(`Rating: ${values.rating}+`);

    if (!chips.length) {
      activeFilters.innerHTML = '';
      return;
    }

    activeFilters.innerHTML = chips.map((chip) => `<span class="filter-pill">${chip}</span>`).join('');
  };

  if (placeSearchForm && placeSearchResults) {
    placeSearchForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const query = document.getElementById('search-query').value.trim();
      const location = document.getElementById('search-location').value.trim();
      const type = document.getElementById('search-type').value.trim();
      const rating = document.getElementById('search-rating').value.trim();
      const params = new URLSearchParams();

      if (query) params.set('q', query);
      if (location) params.set('location', location);
      if (type) params.set('type', type);
      if (rating) params.set('rating', rating);

      renderActiveFilters({ query, type, location, rating });
      setFeedback(searchMessage, 'Searching places...', 'success');
      placeSearchResults.innerHTML = '<div class="loading">Loading results...</div>';

      try {
          // If no filters provided, show hint instead of returning all places
          if (!params.toString()) {
            placeSearchResults.innerHTML = '<div class="empty-state">fill it</div>';
            setFeedback(searchMessage, '');
            return;
          }

          const response = await fetch(`/places/search?${params.toString()}`);
        const data = await response.json();
        if (!response.ok) {
          throw new Error('Search failed.');
        }

        if (!data.length) {
          if (query) {
            placeSearchResults.innerHTML = '<div class="empty-state">nothing to show</div>';
            setFeedback(searchMessage, '');
          } else {
            placeSearchResults.innerHTML = '<div class="empty-state">fill it</div>';
            setFeedback(searchMessage, '');
          }
          return;
        }

        placeSearchResults.innerHTML = data.map((place) => `
          <article class="location-card">
            <h3>${place.name}</h3>
            <p>${place.description}</p>
            <span>${place.location} • ${place.type} • ★ ${place.rating}</span>
          </article>
        `).join('');
        setFeedback(searchMessage, `Showing ${data.length} matching place(s).`, 'success');
      } catch (error) {
        placeSearchResults.innerHTML = '<div class="empty-state">Unable to load search results right now.</div>';
        setFeedback(searchMessage, error.message);
      }
    });
  }

  if (clearFiltersBtn) {
    clearFiltersBtn.addEventListener('click', () => {
      document.getElementById('search-query').value = '';
      document.getElementById('search-location').value = '';
      document.getElementById('search-type').value = '';
      document.getElementById('search-rating').value = '';
      renderActiveFilters({ query: '', type: '', location: '', rating: '' });
      placeSearchResults.innerHTML = '<div class="empty-state">No filters applied yet. Start a new search.</div>';
      setFeedback(searchMessage, 'Filters cleared.', 'success');
    });
  }

  if (menuToggle && topNav) {
    menuToggle.addEventListener('click', () => {
      topNav.classList.toggle('open');
    });
  }

  renderNav();

  const profileSummary = document.getElementById('profile-summary');
  const profileEmail = document.getElementById('profile-email');
  const profileName = document.getElementById('profile-name');
  const profileMessage = document.getElementById('profile-message');

  if (profileSummary) {
    const token = loadToken();
    if (!token) {
      profileSummary.innerHTML = '<p class="message">Please log in to see your profile.</p>';
    } else {
      try {
        const resp = await fetch('/profile', { headers: getAuthHeaders() });
        if (!resp.ok) {
          const errorResult = await resp.json().catch(() => ({}));
          profileSummary.innerHTML = `<p class="message">${errorResult.error || 'Unable to load profile.'}</p>`;
        } else {
          const profile = await resp.json();
          if (profileName) profileName.textContent = profile.name;
          if (profileEmail) profileEmail.textContent = profile.email;
          if (profileMessage) profileMessage.textContent = 'This is your registered profile email.';
        }
      } catch (err) {
        profileSummary.innerHTML = '<p class="message">Unable to load profile.</p>';
      }
    }
  }

  if (dashboardWelcome && dashboardUser) {
    const user = loadUser();
    if (user) {
      dashboardWelcome.textContent = `Welcome back, ${user.name}!`;
      // Do not automatically show profile details here — they appear when clicking the name in the nav.
      dashboardUser.innerHTML = '';
    } else {
      dashboardWelcome.textContent = 'Please log in to view your dashboard.';
      dashboardUser.innerHTML = '<a href="/login">Go to login</a>';
    }
  }

  renderLocations();
  renderFavoritesPage();
});
