// ====== CONFIGURATION ======
const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxs7Jqmyv9qOBl8MevC-uZnx4PIt5ntTBMbuORyuXxfj5YOCfGb00M2K0oIIylZLRCUnw/exec'; // Dán URL từ Google Apps Script
const OWNER_EMAIL = 'tqd.creator@gmail.com'; // Điền email của chủ tiệm
const GOOGLE_CLIENT_ID = 'YOUR_GOOGLE_CLOUD_CLIENT_ID.apps.googleusercontent.com'; // Dán Client ID từ Google Cloud

// DOM Elements
const authContainer = document.getElementById('auth-container');
const userInfoDiv = document.getElementById('user-info');
const userNameSpan = document.getElementById('user-name');
const signOutButton = document.getElementById('sign-out-button');
const customerView = document.getElementById('customer-view');
const ownerView = document.getElementById('owner-view');
const scheduleContainer = document.getElementById('schedule-container');

let userProfile = null; // Store user profile info

// This function runs when the page is loaded
window.onload = () => {
  google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: handleCredentialResponse
  });
  google.accounts.id.renderButton(
    authContainer,
    { theme: "outline", size: "large" }  // customization attributes
  );
  google.accounts.id.prompt(); // also display the One Tap sign-in
};

// Handle the response from Google Sign-In
function handleCredentialResponse(response) {
  // Decode the JWT token to get user profile
  const responsePayload = jwt_decode(response.credential);
  
  userProfile = {
    email: responsePayload.email,
    name: responsePayload.name,
  };
  
  console.log("User signed in:", userProfile);
  updateUIForUser();
}

// Helper to decode JWT
function jwt_decode(token) {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
    return JSON.parse(jsonPayload);
}

// Handle Sign Out
signOutButton.addEventListener('click', () => {
    userProfile = null;
    authContainer.classList.remove('hidden');
    userInfoDiv.classList.add('hidden');
    customerView.classList.add('hidden');
    ownerView.classList.add('hidden');
    console.log('User signed out.');
});

// Update UI based on logged-in user
function updateUIForUser() {
    if (!userProfile) return;

    authContainer.classList.add('hidden');
    userInfoDiv.classList.remove('hidden');
    userNameSpan.textContent = userProfile.name;

    if (userProfile.email === OWNER_EMAIL) {
        // Owner is logged in
        ownerView.classList.remove('hidden');
        customerView.classList.add('hidden');
    } else {
        // Customer is logged in
        customerView.classList.remove('hidden');
        ownerView.classList.add('hidden');
        fetchSchedule();
    }
}

// Fetch schedule data from our Google Apps Script
async function fetchSchedule() {
    scheduleContainer.innerHTML = '<div class="loader"></div>'; // Show loader
    try {
        const response = await fetch(WEB_APP_URL);
        const data = await response.json();
        renderSchedule(data.schedule, data.headers);
    } catch (error) {
        scheduleContainer.innerHTML = '<p>Error loading schedule. Please try again later.</p>';
        console.error('Error fetching schedule:', error);
    }
}

// Display the schedule on the page
function renderSchedule(schedule, headers) {
    let tableHTML = '<table><thead><tr>';
    headers.forEach(header => tableHTML += `<th>${header}</th>`);
    tableHTML += '</tr></thead><tbody>';

    schedule.forEach(row => {
        tableHTML += '<tr>';
        headers.forEach(day => {
            const time = row['Time'];
            const status = row[day];
            
            if (day === 'Time') {
                tableHTML += `<td><strong>${status}</strong></td>`;
            } else {
                if (status === 'free') {
                    tableHTML += `<td><button class="book-btn" data-day="${day}" data-time="${time}">Book</button></td>`;
                } else {
                    tableHTML += `<td><span class="booked">Booked</span></td>`;
                }
            }
        });
        tableHTML += '</tr>';
    });

    tableHTML += '</tbody></table>';
    scheduleContainer.innerHTML = tableHTML;
    
    // Add event listeners to all "Book" buttons
    document.querySelectorAll('.book-btn').forEach(button => {
        button.addEventListener('click', handleBooking);
    });
}

// Handle a booking click
async function handleBooking(event) {
    if (!userProfile) {
        alert('Please sign in to book a slot.');
        return;
    }

    const button = event.target;
    const day = button.dataset.day;
    const time = button.dataset.time;

    if (!confirm(`Confirm booking for ${day} at ${time}?`)) {
        return;
    }

    button.disabled = true;
    button.textContent = 'Booking...';

    const bookingData = {
        day: day,
        time: time,
        email: userProfile.email,
        name: userProfile.name,
    };

    try {
        const response = await fetch(WEB_APP_URL, {
            method: 'POST',
            redirect: 'follow',
            body: JSON.stringify(bookingData),
            headers: {
                'Content-Type': 'text/plain;charset=utf-8',
            },
        });
        const result = await response.json();
        
        if (result.success) {
            alert('Booking successful! An event has been added to the owner\'s calendar.');
            fetchSchedule(); // Refresh the schedule to show the new status
        } else {
            alert(`Booking failed: ${result.message}`);
            button.disabled = false;
            button.textContent = 'Book';
        }

    } catch (error) {
        alert('An error occurred while booking.');
        console.error('Booking error:', error);
        button.disabled = false;
        button.textContent = 'Book';
    }
}