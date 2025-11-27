require("dotenv").config();
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pgp = require("pg-promise")();

const app = express();
app.use(express.json());
app.use(cors());


// Configuration de la connexion à PostgreSQL
const db = pgp({
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
});

db.connect().then((obj) => {
    console.log("Connexion à la base de données réussie !");
    obj.done(); // Libérer la connexion
  })
  .catch((error) => {
    console.error("Erreur de connexion à la base de données :", error);
  });
app.listen(process.env.PORT, () => console.log(`Serveur démarré sur le port ${process.env.PORT}`));

app.post("/register", async (req, res) => {
  // Destructuring correct des champs
  const { Prénom, Nom, Adresse, Numéro_de_téléphone, email, password, confirmPassword } = req.body;

  // Vérification que tous les champs sont présents
  if (!Prénom || !Nom || !Adresse || !Numéro_de_téléphone || !email || !password || !confirmPassword) {
    return res.status(400).json({ message: "Tous les champs sont requis" });
  }

  try {
    // Vérifier si l'utilisateur existe déjà
    const existingUser = await db.oneOrNone(
      "SELECT * FROM users WHERE email = $1",
      [email]
    );

    if (existingUser) {
      return res.status(400).json({ message: "Cet email est déjà utilisé" });
    }

    // Validation du mot de passe
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*])[A-Za-z\d!@#$%^&*]{8,}$/;
    if (!passwordRegex.test(password)) {
      return res.status(400).json({
        message: "Le mot de passe doit contenir au moins 8 caractères, une majuscule, une minuscule, un chiffre et un caractère spécial (!@#$%^&*)",
      });
    }

    // Vérification de la correspondance des mots de passe
    if (password !== confirmPassword) {
      return res.status(400).json({ message: "Les mots de passe ne correspondent pas" });
    }

    // Hachage du mot de passe
    const hashedPassword = await bcrypt.hash(password, 10);

    await db.none(
      `INSERT INTO users 
       (prenom, nom, adresse, telephone, email, password) 
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [Prénom, Nom, Adresse, Numéro_de_téléphone, email, hashedPassword, false]
    );
     const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, {
      expiresIn: "1h",
    });

    // Réponse de succès
    return res.status(201).json({ 
      message: "Utilisateur créé avec succès" ,
      token,
      user: { prenom: user.prenom.trim(),nom: user.nom.trim(), email: user.email.trim ,phone: user.telephone},
    });

  } catch (err) {
    console.error("Erreur lors de l'enregistrement de l'utilisateur :", err);
    
    return res.status(500).json({ 
      message: "Erreur serveur lors de la création de l'utilisateur" 
    });
  }
});
app.post("/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await db.oneOrNone("SELECT * FROM users WHERE email = $1", [
      email,
    ]);
    console.log("Utilisateur trouvé :", user); // Ajoute ce log pour vérifier l'utilisateur récupéré

    if (!user)
      return res.status(400).json({ message: "Utilisateur non trouvé" });



    const isMatch = await bcrypt.compare(password, user.password); // Vérification du mot de passe haché
    console.log("Mot de passe correct :", isMatch); // Affiche la comparaison

    if (isMatch)
      return res.status(400).json({ message: "Mot de passe incorrect" });

    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, {
      expiresIn: "1h",
    });

    return res.json({
      token,
      user: { prenom: user.prenom.trim(),nom: user.nom.trim(), email: user.email.trim() ,phone: user.telephone },
    });
  } catch (err) {
    console.error("Erreur lors de l'authentification :", err);
    res.status(500).json({ message: "Erreur lors de l'authentification" });
  }
});
