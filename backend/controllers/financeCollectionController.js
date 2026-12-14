const FinanceCollection = require("../models/FinanceCollection");

const supportedCollections = new Set(["goals", "groups"]);

const getCollectionFilter = (req, res) => {
  if (!supportedCollections.has(req.params.collection)) {
    res.status(404).json({
      success: false,
      message: "Finance collection not found."
    });
    return null;
  }

  return {
    user: req.user._id,
    collection: req.params.collection
  };
};

const validateItems = (req, res) => {
  if (!req.body || !Array.isArray(req.body.items)) {
    res.status(400).json({
      success: false,
      message: "Items must be provided as a list."
    });
    return false;
  }

  return true;
};

const getFinanceCollection = async (req, res) => {
  const filter = getCollectionFilter(req, res);
  if (!filter) return;

  try {
    const collection = await FinanceCollection.findOne(filter);

    return res.status(200).json({
      success: true,
      initialized: Boolean(collection),
      items: collection?.items || []
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const initializeFinanceCollection = async (req, res) => {
  const filter = getCollectionFilter(req, res);
  if (!filter || !validateItems(req, res)) return;

  try {
    let collection;
    try {
      collection = await FinanceCollection.findOneAndUpdate(
        filter,
        { $setOnInsert: { ...filter, items: req.body.items } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    } catch (error) {
      if (error.code !== 11000) throw error;
      collection = await FinanceCollection.findOne(filter);
    }

    return res.status(200).json({
      success: true,
      items: collection.items
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const updateFinanceCollection = async (req, res) => {
  const filter = getCollectionFilter(req, res);
  if (!filter || !validateItems(req, res)) return;

  try {
    const collection = await FinanceCollection.findOneAndUpdate(
      filter,
      { $set: { items: req.body.items } },
      { upsert: true, new: true, runValidators: true }
    );

    return res.status(200).json({
      success: true,
      items: collection.items
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getFinanceCollection,
  initializeFinanceCollection,
  updateFinanceCollection
};
