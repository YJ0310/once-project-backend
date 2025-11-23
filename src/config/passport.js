const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL,
      scope: ['profile', 'email']
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const email = profile.emails[0].value;
        
        // Check if email is from UM domain
        const isUMEmail = email.endsWith('@siswa.um.edu.my') || 
                         email.endsWith('@um.edu.my');
        
        // Find existing user by Google ID or email
        let user = await User.findOne({
          $or: [
            { googleId: profile.id },
            { email: email }
          ]
        });

        if (user) {
          // Update Google ID if not set
          if (!user.googleId) {
            user.googleId = profile.id;
            await user.save();
          }
          return done(null, user);
        }

        // Create new user from Google profile
        // Extract name
        const firstName = profile.name.givenName || '';
        const lastName = profile.name.familyName || '';
        const avatar = profile.photos[0]?.value || null;

        // For UM students, we need additional info (UM ID, faculty, etc.)
        // This will be collected in a separate onboarding step
        user = new User({
          googleId: profile.id,
          email: email,
          password: Math.random().toString(36).slice(-8), // Random password, won't be used
          profile: {
            firstName: firstName,
            lastName: lastName,
            avatar: avatar,
            // These will be filled during onboarding
            faculty: 'Not Set',
            course: 'Not Set',
            yearOfStudy: 1
          },
          isActive: true,
          needsOnboarding: true // Flag to show onboarding screen
        });

        // For UM emails, try to extract UM ID from email
        if (isUMEmail) {
          const emailPrefix = email.split('@')[0];
          // UM email format is usually: firstname.lastname or umid@siswa.um.edu.my
          // We'll set a temporary UM ID that needs verification
          user.umId = emailPrefix.toUpperCase().substring(0, 9);
        } else {
          // For non-UM emails, generate a temporary UM ID
          user.umId = `GGL${Date.now().toString().slice(-6)}`;
        }

        await user.save();
        return done(null, user);

      } catch (error) {
        return done(error, null);
      }
    }
  )
);

module.exports = passport;
